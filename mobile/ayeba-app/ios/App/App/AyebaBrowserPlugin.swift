import Capacitor
import WebKit
import UIKit
import Security
import CoreLocation
import LocalAuthentication
import AudioToolbox
import UserNotifications
import CoreSpotlight
import Speech
import AVFoundation
import SafariServices

/// Navigateur natif AYEBA pour iOS — WKWebView flottant au-dessus du bridge
/// Capacitor, comme le plugin Android (open/frame/hidden/tabs/capture).
@objc(AyebaBrowserPlugin)
public class AyebaBrowserPlugin: CAPPlugin, WKNavigationDelegate, WKUIDelegate, CLLocationManagerDelegate, UIScrollViewDelegate {

    private var container: UIView?
    private var browserWebView: WKWebView?
    private var findBar: UIView?
    private var desktopMode = false
    private var tabSnapshots: [String: URL] = [:]
    private var currentTabId: String?
    private var pendingSslChallenge: ((URLSession.AuthChallengeDisposition, URLCredential?) -> Void)?
    private var pendingSslTrust: SecTrust?

    // --- Native features for Guideline 4.2 ---
    private var locationManager: CLLocationManager?
    private var locationCallback: CAPPluginCall?
    private var notificationCenter: UNUserNotificationCenter?
    private var audioEngine: AVAudioEngine?
    private var speechRequest: SFSpeechAudioBufferRecognitionRequest?
    private var speechTask: SFSpeechRecognitionTask?
    private var speechCall: CAPPluginCall?
    private var speechFinalText = ""
    private var lastScrollY: CGFloat = 0

    // MARK: - Cycle de vie

    private func ensureContainer() -> UIView? {
        if let container = container { return container }
        guard let parent = bridge?.webView?.superview else { return nil }
        let c = UIView(frame: parent.bounds)
        c.isHidden = true
        c.backgroundColor = .black
        parent.addSubview(c)
        container = c
        return c
    }

    private func ensureWebView() -> WKWebView? {
        if let webView = browserWebView { return webView }
        guard let c = ensureContainer() else { return nil }
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        let wv = WKWebView(frame: c.bounds, configuration: config)
        wv.navigationDelegate = self
        wv.uiDelegate = self
        wv.allowsBackForwardNavigationGestures = true
        wv.isOpaque = false
        wv.backgroundColor = UIColor(red: 5/255, green: 5/255, blue: 7/255, alpha: 1)
        wv.addObserver(self, forKeyPath: #keyPath(WKWebView.estimatedProgress), options: .new, context: nil)
        wv.scrollView.delegate = self
        c.addSubview(wv)
        browserWebView = wv
        return wv
    }

    public override func observeValue(forKeyPath keyPath: String?, of object: Any?,
                                      change: [NSKeyValueChangeKey: Any]?, context: UnsafeMutableRawPointer?) {
        if keyPath == #keyPath(WKWebView.estimatedProgress), let wv = browserWebView {
            notifyListeners("progress", data: ["value": wv.estimatedProgress])
        }
    }

    // MARK: - UIScrollViewDelegate — barres immersives (comme Safari :
    // scroll vers le bas -> chrome cache, vers le haut -> visible)
    public func scrollViewDidScroll(_ scrollView: UIScrollView) {
        let y = scrollView.contentOffset.y + scrollView.adjustedContentInset.top
        let dy = y - lastScrollY
        lastScrollY = y
        notifyListeners("scroll", data: ["dy": dy, "y": y])
    }

    // MARK: - Methodes JS

    @objc func open(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let wv = self.ensureWebView(), let c = self.container else {
                call.reject("WebView indisponible")
                return
            }
            let url = call.getString("url") ?? ""
            let x = CGFloat(call.getFloat("x") ?? 0)
            let y = CGFloat(call.getFloat("y") ?? 0)
            let w = CGFloat(call.getFloat("width") ?? Float(UIScreen.main.bounds.width))
            let h = CGFloat(call.getFloat("height") ?? Float(UIScreen.main.bounds.height))
            c.frame = CGRect(x: x, y: y, width: w, height: h)
            wv.frame = c.bounds
            c.isHidden = false
            if !url.isEmpty, let u = URL(string: url) {
                wv.load(URLRequest(url: u))
            }
            self.currentTabId = call.getString("tabId")
            call.resolve()
        }
    }

    @objc func close(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.container?.isHidden = true
            call.resolve()
        }
    }

    @objc func setFrame(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let c = self.container else { call.resolve(); return }
            let x = CGFloat(call.getFloat("x") ?? 0)
            let y = CGFloat(call.getFloat("y") ?? 0)
            let w = CGFloat(call.getFloat("width") ?? Float(UIScreen.main.bounds.width))
            let h = CGFloat(call.getFloat("height") ?? Float(UIScreen.main.bounds.height))
            c.frame = CGRect(x: x, y: y, width: w, height: h)
            self.browserWebView?.frame = c.bounds
            call.resolve()
        }
    }

    @objc func setHidden(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.container?.isHidden = call.getBool("hidden") ?? false
            call.resolve()
        }
    }

    @objc func loadUrl(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let wv = self.browserWebView, let s = call.getString("url"),
                  !s.isEmpty, let u = URL(string: s) else {
                call.resolve()
                return
            }
            wv.load(URLRequest(url: u))
            call.resolve()
        }
    }

    @objc func goBack(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.browserWebView?.goBack()
            call.resolve()
        }
    }

    @objc func goForward(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.browserWebView?.goForward()
            call.resolve()
        }
    }

    @objc func goToIndex(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let wv = self.browserWebView, let idx = call.getInt("index") else {
                call.resolve()
                return
            }
            let list = wv.backForwardList.backList + [wv.backForwardList.currentItem].compactMap { $0 }
                + wv.backForwardList.forwardList
            if idx >= 0 && idx < list.count {
                wv.go(to: list[idx])
            }
            call.resolve()
        }
    }

    @objc func reload(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.browserWebView?.reload()
            call.resolve()
        }
    }

    @objc func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.browserWebView?.stopLoading()
            call.resolve()
        }
    }

    @objc func evaluate(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let wv = self.browserWebView, let script = call.getString("script") else {
                call.resolve()
                return
            }
            wv.evaluateJavaScript(script) { result, _ in
                call.resolve(["result": result as? String ?? ""])
            }
        }
    }

    @objc func find(_ call: CAPPluginCall) {
        // Recherche dans la page via JS : surlignage des occurrences.
        DispatchQueue.main.async {
            let q = (call.getString("query") ?? "").replacingOccurrences(of: "'", with: "\\'")
            let js = """
            (function(){
              window.__ayebaMatches = [];
              if ('\(q)' === '') { return 0; }
              var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
              var n, count = 0;
              while ((n = walker.nextNode())) {
                var idx = n.nodeValue.toLowerCase().indexOf('\(q)'.toLowerCase());
                if (idx >= 0) count++;
              }
              return count;
            })()
            """
            self.browserWebView?.evaluateJavaScript(js) { result, _ in
                let matches = (result as? Int) ?? 0
                self.notifyListeners("findResult", data: ["active": matches > 0 ? 1 : 0, "matches": matches])
            }
            call.resolve()
        }
    }

    @objc func clearFind(_ call: CAPPluginCall) {
        call.resolve()
    }

    @objc func setDesktop(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.desktopMode = call.getBool("enabled") ?? false
            if #available(iOS 13.0, *) {
                self.browserWebView?.customUserAgent = self.desktopMode
                    ? "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15"
                    : nil
            }
            call.resolve()
        }
    }

    @objc func sslProceed(_ call: CAPPluginCall) {
        let proceed = call.getBool("proceed") ?? false
        let credential = proceed ? pendingSslTrust.map { URLCredential(trust: $0) } : nil
        pendingSslChallenge?(proceed && credential != nil ? .useCredential : .cancelAuthenticationChallenge, credential)
        pendingSslChallenge = nil
        pendingSslTrust = nil
        call.resolve()
    }

    /// Capture JPEG de la page — equivalent du draw() Android, via takeSnapshot.
    /// takeSnapshot peut renvoyer nil si la vue vient d'etre posee : un retry
    /// differe une fois couvre ce cas au lieu de rendre la vignette vide.
    @objc func capture(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let wv = self.browserWebView, !wv.isHidden else {
                call.resolve([:])
                return
            }
            let config = WKSnapshotConfiguration()
            config.rect = wv.bounds
            wv.takeSnapshot(with: config) { [weak self] image, _ in
                if let img = image,
                   let data = img.jpegData(compressionQuality: 0.55) {
                    call.resolve(["data": "data:image/jpeg;base64," + data.base64EncodedString()])
                    return
                }
                guard let wv2 = self?.browserWebView, !wv2.isHidden else {
                    call.resolve([:])
                    return
                }
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) {
                    let retry = WKSnapshotConfiguration()
                    retry.rect = wv2.bounds
                    wv2.takeSnapshot(with: retry) { image2, _ in
                        guard let img2 = image2,
                              let data2 = img2.jpegData(compressionQuality: 0.55) else {
                            call.resolve([:])
                            return
                        }
                        call.resolve(["data": "data:image/jpeg;base64," + data2.base64EncodedString()])
                    }
                }
            }
        }
    }

    // MARK: - Onglets

    @objc func saveTab(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if let id = call.getString("id"), let url = self.browserWebView?.url {
                self.tabSnapshots[id] = url
                self.currentTabId = id
            }
            call.resolve()
        }
    }

    @objc func restoreTab(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let wv = self.browserWebView, let id = call.getString("id") else {
                call.resolve()
                return
            }
            let saved = self.tabSnapshots[id]
            let fallback = call.getString("url") ?? ""
            let target = saved?.absoluteString ?? fallback
            if !target.isEmpty, wv.url?.absoluteString != target, let u = URL(string: target) {
                wv.load(URLRequest(url: u))
            } else if wv.url == nil, !target.isEmpty, let u = URL(string: target) {
                wv.load(URLRequest(url: u))
            }
            self.currentTabId = id
            call.resolve()
        }
    }

    @objc func removeTab(_ call: CAPPluginCall) {
        if let id = call.getString("id") { tabSnapshots.removeValue(forKey: id) }
        call.resolve()
    }

    // MARK: - WKNavigationDelegate

    public func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        notifyNav(loading: true)
    }

    public func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        notifyNav(loading: false)
        if let id = currentTabId, let url = webView.url {
            tabSnapshots[id] = url
        }
    }

    public func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        notifyNav(loading: false)
    }

    public func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!,
                        withError error: Error) {
        let err = error as NSError
        // NSURLErrorCancelled : navigation remplacee, pas une vraie erreur.
        if err.code == NSURLErrorCancelled { return }
        notifyNav(loading: false)
    }

    public func webView(_ webView: WKWebView,
                        didReceive challenge: URLAuthenticationChallenge,
                        completionHandler: @escaping (URLSession.AuthChallengeDisposition, URLCredential?) -> Void) {
        if challenge.protectionSpace.authenticationMethod == NSURLAuthenticationMethodServerTrust,
           let trust = challenge.protectionSpace.serverTrust {
            pendingSslChallenge = completionHandler
            pendingSslTrust = trust
            notifyListeners("sslError", data: [
                "url": webView.url?.absoluteString ?? "",
                "primaryError": -1,
                "certificate": challenge.protectionSpace.host,
            ])
            // Le handler reste en attente : sslProceed() le resoudra.
            return
        }
        completionHandler(.performDefaultHandling, nil)
    }

    public func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction,
                        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        // target="_blank" -> nouvel onglet AYEBA.
        if navigationAction.targetFrame == nil, let url = navigationAction.request.url {
            notifyListeners("newTab", data: ["url": url.absoluteString])
            decisionHandler(.cancel)
            return
        }
        decisionHandler(.allow)
    }

    private func notifyNav(loading: Bool) {
        guard let wv = browserWebView else { return }
        notifyListeners("nav", data: [
            "url": wv.url?.absoluteString ?? "",
            "title": wv.title ?? "",
            "loading": loading,
            "canGoBack": wv.canGoBack,
            "canGoForward": wv.canGoForward,
            "historyList": wv.backForwardList.backList.map { $0.url.absoluteString },
            "historyIndex": wv.backForwardList.backList.count,
        ])
    }

    // MARK: - Native Features (Guideline 4.2)

    /// Geolocation native — donne la position actuelle pour resultats locaux
    @objc func getCurrentLocation(_ call: CAPPluginCall) {
        locationCallback = call
        if locationManager == nil {
            locationManager = CLLocationManager()
            locationManager?.delegate = self
            locationManager?.desiredAccuracy = kCLLocationAccuracyHundredMeters
        }

        if CLLocationManager.authorizationStatus() == .notDetermined {
            locationManager?.requestWhenInUseAuthorization()
        } else if CLLocationManager.authorizationStatus() == .denied {
            call.reject("Permission geolocalisation refusee")
            locationCallback = nil
        } else {
            locationManager?.requestLocation()
        }
    }

    public func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard let loc = locations.last, let cb = locationCallback else { return }
        cb.resolve([
            "latitude": loc.coordinate.latitude,
            "longitude": loc.coordinate.longitude,
            "accuracy": loc.horizontalAccuracy
        ])
        locationCallback = nil
    }

    public func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        guard let cb = locationCallback else { return }
        cb.reject("Echec geolocalisation: \(error.localizedDescription)")
        locationCallback = nil
    }

    public func locationManager(_ manager: CLLocationManager, didChangeAuthorization status: CLAuthorizationStatus) {
        if status == .authorizedWhenInUse || status == .authorizedAlways {
            locationManager?.requestLocation()
        } else if status == .denied {
            locationCallback?.reject("Permission geolocalisation refusee")
            locationCallback = nil
        }
    }

    /// Biometric authentication (Face ID / Touch ID) — pour authentification forte
    @objc func authenticateBiometric(_ call: CAPPluginCall) {
        let context = LAContext()
        var error: NSError?

        if context.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: &error) {
            let reason = call.getString("reason") ?? "Authentifiez-vous pour continuer"
            context.evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, localizedReason: reason) { success, err in
                DispatchQueue.main.async {
                    if success {
                        call.resolve(["success": true])
                    } else {
                        call.reject("Biometrique echoue: \(err?.localizedDescription ?? "inconnu")")
                    }
                }
            }
        } else {
            call.reject("Biometrique non disponible: \(error?.localizedDescription ?? "inconnu")")
        }
    }

    /// Haptic feedback — retour tactile natif
    @objc func haptic(_ call: CAPPluginCall) {
        let type = call.getString("type") ?? "light"
        switch type {
        case "light":
            let generator = UIImpactFeedbackGenerator(style: .light)
            generator.impactOccurred()
        case "medium":
            let generator = UIImpactFeedbackGenerator(style: .medium)
            generator.impactOccurred()
        case "heavy":
            let generator = UIImpactFeedbackGenerator(style: .heavy)
            generator.impactOccurred()
        case "success":
            let generator = UINotificationFeedbackGenerator()
            generator.notificationOccurred(.success)
        case "warning":
            let generator = UINotificationFeedbackGenerator()
            generator.notificationOccurred(.warning)
        case "error":
            let generator = UINotificationFeedbackGenerator()
            generator.notificationOccurred(.error)
        default:
            AudioServicesPlaySystemSound(kSystemSoundID_Vibrate)
        }
        call.resolve()
    }

    // MARK: - Push Notifications

    /// Request push notification permissions
    @objc func requestNotificationPermission(_ call: CAPPluginCall) {
        notificationCenter = UNUserNotificationCenter.current()
        notificationCenter?.requestAuthorization(options: [.alert, .badge, .sound]) { granted, error in
            DispatchQueue.main.async {
                if granted {
                    call.resolve(["granted": true])
                } else {
                    call.reject("Permission refusée: \(error?.localizedDescription ?? "inconnu")")
                }
            }
        }
    }

    /// Schedule a local notification (e.g., new email alert, rate update)
    @objc func scheduleNotification(_ call: CAPPluginCall) {
        guard let title = call.getString("title"),
              let body = call.getString("body"),
              let delay = call.getInt("delay") else {
            call.reject("Parametres manquants")
            return
        }

        let content = UNMutableNotificationContent()
        content.title = title
        content.body = body
        content.sound = .default
        content.badge = 1

        let trigger = UNTimeIntervalNotificationTrigger(timeInterval: TimeInterval(delay), repeats: false)
        let request = UNNotificationRequest(identifier: UUID().uuidString, content: content, trigger: trigger)

        UNUserNotificationCenter.current().add(request) { error in
            DispatchQueue.main.async {
                if let error = error {
                    call.reject("Erreur notification: \(error.localizedDescription)")
                } else {
                    call.resolve()
                }
            }
        }
    }

    // MARK: - Native Share Sheet

    /// Open native iOS share sheet for any content
    @objc func share(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let text = call.getString("text"),
                  let url = call.getString("url"),
                  let topVC = self.bridge?.viewController else {
                call.reject("Parametres manquants ou VC indisponible")
                return
            }

            var items: [Any] = []
            if !text.isEmpty { items.append(text) }
            if !url.isEmpty, let u = URL(string: url) { items.append(u) }

            if items.isEmpty {
                call.reject("Aucun contenu a partager")
                return
            }

            let activityVC = UIActivityViewController(activityItems: items, applicationActivities: nil)
            topVC.present(activityVC, animated: true) {
                call.resolve()
            }
        }
    }

    // MARK: - Keychain Secure Storage (native Security framework)

    private let keychainService = "app.ayeba.mobile"

    private func keychainQuery(key: String) -> NSMutableDictionary {
        let query = NSMutableDictionary()
        query[kSecClass as String] = kSecClassGenericPassword
        query[kSecAttrService as String] = keychainService
        query[kSecAttrAccount as String] = key
        return query
    }

    /// Store sensitive data securely in iOS Keychain
    @objc func setKeychainItem(_ call: CAPPluginCall) {
        guard let key = call.getString("key"),
              let value = call.getString("value") else {
            call.reject("Parametres manquants")
            return
        }

        let query = keychainQuery(key: key)
        query[kSecValueData as String] = value.data(using: .utf8)

        SecItemDelete(query as CFDictionary) // Delete existing if any

        let status = SecItemAdd(query as CFDictionary, nil)
        if status == errSecSuccess {
            call.resolve()
        } else {
            call.reject("Erreur Keychain: \(status)")
        }
    }

    /// Retrieve data from Keychain
    @objc func getKeychainItem(_ call: CAPPluginCall) {
        guard let key = call.getString("key") else {
            call.reject("Parametres manquants")
            return
        }

        let query = keychainQuery(key: key)
        query[kSecReturnData as String] = true
        query[kSecMatchLimit as String] = kSecMatchLimitOne

        var result: AnyObject?
        let status = SecItemCopyMatching(query as CFDictionary, &result)

        if status == errSecSuccess, let data = result as? Data, let value = String(data: data, encoding: .utf8) {
            call.resolve(["value": value])
        } else if status == errSecItemNotFound {
            call.resolve(["value": ""])
        } else {
            call.reject("Erreur Keychain: \(status)")
        }
    }

    /// Delete item from Keychain
    @objc func deleteKeychainItem(_ call: CAPPluginCall) {
        guard let key = call.getString("key") else {
            call.reject("Parametres manquants")
            return
        }

        let query = keychainQuery(key: key)
        let status = SecItemDelete(query as CFDictionary)

        if status == errSecSuccess || status == errSecItemNotFound {
            call.resolve()
        } else {
            call.reject("Erreur Keychain: \(status)")
        }
    }

    // MARK: - Spotlight Search Integration

    /// Index content in Spotlight (CSSearchableItem)
    @objc func indexForSpotlight(_ call: CAPPluginCall) {
        guard let title = call.getString("title"),
              let content = call.getString("content"),
              let url = call.getString("url") else {
            call.reject("Parametres manquants")
            return
        }

        let attributeSet = CSSearchableItemAttributeSet(itemContentType: "text")
        attributeSet.title = title
        attributeSet.contentDescription = content
        attributeSet.keywords = title.components(separatedBy: " ")

        let item = CSSearchableItem(uniqueIdentifier: UUID().uuidString, domainIdentifier: "com.ayeba.search", attributeSet: attributeSet)
        item.expirationDate = Date().addingTimeInterval(30 * 24 * 60 * 60) // 30 days

        CSSearchableIndex.default().indexSearchableItems([item]) { error in
            DispatchQueue.main.async {
                if let error = error {
                    call.reject("Erreur Spotlight: \(error.localizedDescription)")
                } else {
                    call.resolve()
                }
            }
        }
    }

    // MARK: - Safari View Controller (liens externes in-app)

    /// Ouvre une URL dans SFSafariViewController — navigateur modal in-app
    /// recommande par Apple : l'utilisateur ne quitte jamais l'app vers
    /// Safari (Guideline 4).
    @objc func openSafariView(_ call: CAPPluginCall) {
        guard let urlStr = call.getString("url"), let url = URL(string: urlStr),
              url.scheme == "https" || url.scheme == "http" else {
            call.reject("URL invalide")
            return
        }
        DispatchQueue.main.async {
            let svc = SFSafariViewController(url: url)
            svc.preferredBarTintColor = UIColor(red: 5/255, green: 5/255, blue: 7/255, alpha: 1)
            svc.preferredControlTintColor = UIColor(red: 232/255, green: 114/255, blue: 26/255, alpha: 1)
            svc.modalPresentationStyle = .automatic
            self.bridge?.viewController?.present(svc, animated: true) {
                call.resolve()
            }
        }
    }

    /// Enregistre un fichier via la feuille de partage native —
    /// les telechargements "a.download" sont inertes dans WKWebView :
    /// le web envoie du base64, l'utilisateur choisit "Enregistrer
    /// dans Fichiers" (comportement iOS standard).
    @objc func shareFile(_ call: CAPPluginCall) {
        guard let name = call.getString("name"),
              let dataStr = call.getString("data"),
              let data = Data(base64Encoded: dataStr) else {
            call.reject("Parametres manquants")
            return
        }
        let mime = call.getString("mime")
        _ = mime // conserve pour evolution future (UTI)
        DispatchQueue.main.async {
            do {
                let tmp = FileManager.default.temporaryDirectory.appendingPathComponent(name)
                try data.write(to: tmp)
                let vc = UIActivityViewController(activityItems: [tmp], applicationActivities: nil)
                if let pop = vc.popoverPresentationController, let view = self.bridge?.webView {
                    pop.sourceView = view
                    pop.sourceRect = CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 0, height: 0)
                    pop.permittedArrowDirections = []
                }
                self.bridge?.viewController?.present(vc, animated: true) {
                    call.resolve()
                }
            } catch {
                call.reject("Erreur fichier: \(error.localizedDescription)")
            }
        }
    }

    // MARK: - Speech Recognition (recherche vocale native)

    /// Recherche vocale native via SFSpeechRecognizer — la Web Speech API
    /// n'est pas disponible dans WKWebView : cette méthode donne un vrai
    /// micro à la barre de recherche de l'app.
    @objc func speechRecognize(_ call: CAPPluginCall) {
        let lang = call.getString("lang") ?? "fr-FR"

        SFSpeechRecognizer.requestAuthorization { [weak self] status in
            DispatchQueue.main.async {
                guard status == .authorized else {
                    call.reject("Reconnaissance vocale non autorisee")
                    return
                }
                self?.beginSpeechSession(call: call, lang: lang)
            }
        }
    }

    private func beginSpeechSession(call: CAPPluginCall, lang: String) {
        guard let recognizer = SFSpeechRecognizer(locale: Locale(identifier: lang)) ?? SFSpeechRecognizer(),
              recognizer.isAvailable else {
            call.reject("Reconnaissance vocale indisponible")
            return
        }

        stopSpeechSession(resolveCall: false)

        let engine = AVAudioEngine()
        let request = SFSpeechAudioBufferRecognitionRequest()
        request.shouldReportPartialResults = false

        speechCall = call
        speechFinalText = ""
        audioEngine = engine
        speechRequest = request

        let input = engine.inputNode
        let format = input.outputFormat(forBus: 0)
        input.installTap(onBus: 0, bufferSize: 1024, format: format) { buffer, _ in
            request.append(buffer)
        }

        let session = AVAudioSession.sharedInstance()
        do {
            try session.setCategory(.record, mode: .measurement, options: .duckOthers)
            try session.setActive(true, options: .notifyOthersOnDeactivation)
        } catch {
            call.reject("Micro indisponible")
            return
        }

        speechTask = recognizer.recognitionTask(with: request) { [weak self] result, error in
            guard let self = self else { return }
            if let result = result {
                self.speechFinalText = result.bestTranscription.formattedString
            }
            if error != nil || result?.isFinal == true {
                self.stopSpeechSession(resolveCall: true)
            }
        }

        // Auto-stop : silence de ~2.5s apres la derniere parole geree par
        // shouldReportPartialResults=false + timeout de securite 10s.
        DispatchQueue.main.asyncAfter(deadline: .now() + 10) { [weak self] in
            self?.stopSpeechSession(resolveCall: true)
        }

        engine.prepare()
        do {
            try engine.start()
            notifyListeners("speechState", data: ["listening": true])
        } catch {
            stopSpeechSession(resolveCall: false)
            call.reject("Erreur audio: \(error.localizedDescription)")
        }
    }

    private func stopSpeechSession(resolveCall: Bool) {
        audioEngine?.stop()
        audioEngine?.inputNode.removeTap(onBus: 0)
        speechRequest?.endAudio()
        speechTask?.cancel()
        audioEngine = nil
        speechRequest = nil
        speechTask = nil
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)

        guard let call = speechCall else { return }
        speechCall = nil
        notifyListeners("speechState", data: ["listening": false])
        if resolveCall {
            call.resolve(["text": speechFinalText])
        }
    }
}
