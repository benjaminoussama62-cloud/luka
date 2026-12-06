import UIKit
import Capacitor

@UIApplicationMain
class AppDelegate: UIResponder, UIApplicationDelegate {

    var window: UIWindow?

    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        // Splash animé natif — identique à SplashLoadingView Android : cadre
        // arrondi + enveloppe dégradée + ligne lumineuse, fondu sortant quand
        // le webmail a eu le temps de charger. Affiché une seule fois par
        // lancement (didFinishLaunching == onCreate Android).
        DispatchQueue.main.async { self.showSplash() }
        return true
    }

    private func showSplash() {
        guard let window = self.window else { return }
        let overlay = UIView(frame: window.bounds)
        overlay.backgroundColor = UIColor(red: 5.0/255.0, green: 5.0/255.0, blue: 7.0/255.0, alpha: 1)
        overlay.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        overlay.isUserInteractionEnabled = false

        let box = MailSplashLoadingView()
        box.translatesAutoresizingMaskIntoConstraints = false
        overlay.addSubview(box)

        let brand = UILabel()
        brand.attributedText = NSAttributedString(
            string: "Ayeba Mail",
            attributes: [.kern: 0.64]) // 0.04em à 16pt, comme Android
        brand.textColor = UIColor(red: 232.0/255.0, green: 234.0/255.0, blue: 240.0/255.0, alpha: 1)
        brand.font = UIFont.systemFont(ofSize: 16, weight: .medium)
        brand.translatesAutoresizingMaskIntoConstraints = false
        overlay.addSubview(brand)

        NSLayoutConstraint.activate([
            box.centerXAnchor.constraint(equalTo: overlay.centerXAnchor),
            box.centerYAnchor.constraint(equalTo: overlay.centerYAnchor, constant: -20),
            box.widthAnchor.constraint(equalToConstant: 150),
            box.heightAnchor.constraint(equalToConstant: 150),
            brand.topAnchor.constraint(equalTo: box.bottomAnchor, constant: 24),
            brand.centerXAnchor.constraint(equalTo: overlay.centerXAnchor),
        ])

        window.addSubview(overlay)

        // Le webmail charge derrière : fondu sortant après 2,4 s (Android idem).
        DispatchQueue.main.asyncAfter(deadline: .now() + 2.4) {
            UIView.animate(withDuration: 0.45, animations: { overlay.alpha = 0 }) { _ in
                overlay.removeFromSuperview()
            }
        }
    }

    func applicationWillResignActive(_ application: UIApplication) {
        // Sent when the application is about to move from active to inactive state. This can occur for certain types of temporary interruptions (such as an incoming phone call or SMS message) or when the user quits the application and it begins the transition to the background state.
        // Use this method to pause ongoing tasks, disable timers, and invalidate graphics rendering callbacks. Games should use this method to pause the game.
    }

    func applicationDidEnterBackground(_ application: UIApplication) {
        // Use this method to release shared resources, save user data, invalidate timers, and store enough application state information to restore your application to its current state in case it is terminated later.
        // If your application supports background execution, this method is called instead of applicationWillTerminate: when the user quits.
    }

    func applicationWillEnterForeground(_ application: UIApplication) {
        // Called as part of the transition from the background to the active state; here you can undo many of the changes made on entering the background.
    }

    func applicationDidBecomeActive(_ application: UIApplication) {
        // Restart any tasks that were paused (or not yet started) while the application was inactive. If the application was previously in the background, optionally refresh the user interface.
    }

    func applicationWillTerminate(_ application: UIApplication) {
        // Called when the application is about to terminate. Save data if appropriate. See also applicationDidEnterBackground:.
    }

    func application(_ app: UIApplication, open url: URL, options: [UIApplication.OpenURLOptionsKey: Any] = [:]) -> Bool {
        // Called when the app was launched with a url. Feel free to add additional processing here,
        // but if you want the App API to support tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(app, open: url, options: options)
    }

    func application(_ application: UIApplication, continue userActivity: NSUserActivity, restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void) -> Bool {
        // Called when the app was launched with an activity, including Universal Links.
        // Feel free to add additional processing here, but if you want the App API to support
        // tracking app url opens, make sure to keep this call
        return ApplicationDelegateProxy.shared.application(application, continue: userActivity, restorationHandler: restorationHandler)
    }

}

// Écran de chargement : même rendu que SplashLoadingView.java Android —
// cadre arrondi + enveloppe en dégradé cyan→bleu→orange + segment lumineux
// qui court le long du cadre (~24 % du périmètre, boucle 1,7 s).
final class MailSplashLoadingView: UIView {

    private let frameLayer = CAShapeLayer()
    private let runnerMask = CAShapeLayer()
    private let envMask = CAShapeLayer()
    private let runnerGradient = CAGradientLayer()
    private let envGradient = CAGradientLayer()

    private static let cyan = UIColor(red: 125.0/255.0, green: 240.0/255.0, blue: 255.0/255.0, alpha: 1).cgColor
    private static let blue = UIColor(red: 0, green: 180.0/255.0, blue: 255.0/255.0, alpha: 1).cgColor
    private static let orange = UIColor(red: 232.0/255.0, green: 93.0/255.0, blue: 4.0/255.0, alpha: 1).cgColor

    override init(frame: CGRect) { super.init(frame: frame); setup() }
    required init?(coder: NSCoder) { super.init(coder: coder); setup() }

    private func setup() {
        backgroundColor = .clear
        frameLayer.fillColor = UIColor.clear.cgColor
        frameLayer.strokeColor = UIColor(red: 0, green: 180.0/255.0, blue: 1, alpha: 0.35).cgColor
        layer.addSublayer(frameLayer)

        for g in [runnerGradient, envGradient] {
            g.colors = [Self.cyan, Self.blue, Self.orange]
            g.locations = [0, 0.45, 1]
            g.startPoint = CGPoint(x: 0, y: 0)
            g.endPoint = CGPoint(x: 1, y: 1)
            layer.addSublayer(g)
        }
        envMask.fillColor = UIColor.clear.cgColor
        envMask.strokeColor = UIColor.black.cgColor
        envMask.lineCap = .round
        envMask.lineJoin = .round
        envGradient.mask = envMask

        runnerMask.fillColor = UIColor.clear.cgColor
        runnerMask.strokeColor = UIColor.black.cgColor
        runnerMask.lineCap = .round
        runnerGradient.mask = runnerMask
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        let s = bounds.width / 512.0
        guard s > 0 else { return }

        // Cadre 22..490, rayon 92 — identique Android.
        let framePath = UIBezierPath(
            roundedRect: CGRect(x: 22*s, y: 22*s, width: 468*s, height: 468*s),
            cornerRadius: 92*s).cgPath
        frameLayer.path = framePath
        frameLayer.lineWidth = 6*s

        // Enveloppe : corps 104..408 x 158..354 r30 + chevron — le mask doit
        // être dans les coordonnées LOCALES du gradient (origine 0,0).
        let envBox = UIBezierPath(
            roundedRect: CGRect(x: 0, y: 0, width: 304*s, height: 196*s),
            cornerRadius: 30*s)
        envBox.move(to: CGPoint(x: 14*s, y: 24*s))
        envBox.addLine(to: CGPoint(x: 152*s, y: 138*s))
        envBox.addLine(to: CGPoint(x: 290*s, y: 24*s))
        envMask.path = envBox.cgPath
        envMask.lineWidth = 24*s
        envGradient.frame = CGRect(x: 104*s, y: 158*s, width: 304*s, height: 196*s)
        envGradient.startPoint = CGPoint(x: 0.2, y: 0.1)
        envGradient.endPoint = CGPoint(x: 0.8, y: 0.9)

        // Segment lumineux : dash de 24 % du périmètre qui tourne en boucle.
        // Périmètre du rect arrondi : 4 côtés droits + cercle complet.
        let perimeter = (4*(468 - 2*92) + 2*CGFloat.pi*92) * s
        runnerMask.path = framePath
        runnerMask.lineWidth = 10*s
        runnerMask.lineDashPattern = [NSNumber(value: 0.24*perimeter),
                                      NSNumber(value: 0.76*perimeter)]
        runnerGradient.frame = bounds

        runnerMask.removeAnimation(forKey: "runner")
        let anim = CABasicAnimation(keyPath: "lineDashPhase")
        anim.fromValue = 0
        anim.toValue = -perimeter
        anim.duration = 1.7
        anim.repeatCount = .infinity
        anim.timingFunction = CAMediaTimingFunction(name: .linear)
        runnerMask.add(anim, forKey: "runner")
    }
}
