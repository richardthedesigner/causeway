import ActivityKit
import AVFoundation
import Capacitor
import CoreLocation
import Foundation

/// Guidance that keeps going with the screen locked (FEAT-109, D-127).
///
/// - Location: a CLLocationManager that keeps updating in the background while a journey runs, with the
///   blue indicator showing. It needs only "While Using" permission, because the journey starts in the app.
/// - Speech: AVSpeechSynthesizer with a voice-prompt audio session, which ducks music and keeps talking
///   on the lock screen. The web view's speechSynthesis stops when the screen locks.
/// - The lock screen and Dynamic Island: a Live Activity with the next turn, its distance, a hazard
///   coming up and the arrival time.
///
/// The route logic stays in the web app (@causeway/router's Navigator): positions go up as "position"
/// events and the app sends back what to say and show.
@objc(GuidancePlugin)
public class GuidancePlugin: CAPPlugin, CAPBridgedPlugin, CLLocationManagerDelegate, AVSpeechSynthesizerDelegate {
    public let identifier = "GuidancePlugin"
    public let jsName = "Guidance"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "start", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "update", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "say", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stop", returnType: CAPPluginReturnPromise)
    ]

    private var manager: CLLocationManager?
    private let voice = AVSpeechSynthesizer()
    private var destination = ""
    /// A LiveGuidance on iOS 16.2 and later, nil before.
    private var live: AnyObject?

    override public func load() {
        voice.delegate = self
    }

    // MARK: - Calls from the web app

    /// Start following the position. Positions arrive as "position" events, failures as "error" events
    /// with code 1 (turned down or switched off) or 2 (no fix).
    @objc func start(_ call: CAPPluginCall) {
        destination = call.getString("destination") ?? ""
        DispatchQueue.main.async {
            let m = self.manager ?? CLLocationManager()
            m.delegate = self
            m.desiredAccuracy = kCLLocationAccuracyBest
            m.distanceFilter = 2
            m.activityType = .otherNavigation
            m.pausesLocationUpdatesAutomatically = false
            self.manager = m
            if self.authorised(m) {
                self.begin(m)
            } else if self.status(m) == .notDetermined {
                m.requestWhenInUseAuthorization()
            } else {
                self.notifyListeners("error", data: ["code": 1])
            }
            call.resolve()
        }
    }

    /// What the lock screen shows. Starts the Live Activity on the first call.
    @objc func update(_ call: CAPPluginCall) {
        guard #available(iOS 16.2, *) else { return call.resolve() }
        let state = GuidanceAttributes.ContentState(
            instruction: call.getString("instruction") ?? "",
            distance: call.getString("distance") ?? "",
            symbol: call.getString("symbol") ?? "arrow.up",
            hazard: call.getString("hazard"),
            remaining: call.getString("remaining") ?? "",
            eta: call.getString("eta") ?? "",
            arrived: call.getBool("arrived") ?? false
        )
        let guide = (live as? LiveGuidance) ?? LiveGuidance()
        live = guide
        guide.show(state, destination: destination)
        call.resolve()
    }

    /// Say an instruction aloud, over other audio, screen locked or not.
    @objc func say(_ call: CAPPluginCall) {
        let text = call.getString("text") ?? ""
        guard !text.isEmpty else { return call.resolve() }
        DispatchQueue.main.async {
            let session = AVAudioSession.sharedInstance()
            try? session.setCategory(.playback, mode: .voicePrompt, options: [.duckOthers, .interruptSpokenAudioAndMixWithOthers])
            try? session.setActive(true)
            let u = AVSpeechUtterance(string: text)
            u.voice = AVSpeechSynthesisVoice(language: "en-GB")
            if self.voice.isSpeaking { self.voice.stopSpeaking(at: .immediate) }
            self.voice.speak(u)
            call.resolve()
        }
    }

    /// End the journey: stop location, and take the Live Activity down (after two minutes on arrival).
    @objc func stop(_ call: CAPPluginCall) {
        let arrived = call.getBool("arrived") ?? false
        DispatchQueue.main.async {
            if let m = self.manager {
                m.stopUpdatingLocation()
                m.allowsBackgroundLocationUpdates = false
                m.delegate = nil
            }
            self.manager = nil
            if #available(iOS 16.2, *), let guide = self.live as? LiveGuidance { guide.end(arrived: arrived) }
            self.live = nil
            call.resolve()
        }
    }

    // MARK: - Location

    private func status(_ m: CLLocationManager) -> CLAuthorizationStatus {
        m.authorizationStatus
    }

    private func authorised(_ m: CLLocationManager) -> Bool {
        let s = status(m)
        return s == .authorizedWhenInUse || s == .authorizedAlways
    }

    private func begin(_ m: CLLocationManager) {
        // Needs "location" in UIBackgroundModes (Info.plist), or this line crashes.
        m.allowsBackgroundLocationUpdates = true
        m.showsBackgroundLocationIndicator = true
        m.startUpdatingLocation()
    }

    public func locationManagerDidChangeAuthorization(_ m: CLLocationManager) {
        guard m === manager else { return }
        if authorised(m) {
            begin(m)
        } else if status(m) != .notDetermined {
            notifyListeners("error", data: ["code": 1])
        }
    }

    public func locationManager(_ m: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard let l = locations.last, l.horizontalAccuracy >= 0 else { return }
        var data: [String: Any] = ["lon": l.coordinate.longitude, "lat": l.coordinate.latitude, "accuracy": l.horizontalAccuracy]
        if l.course >= 0 { data["heading"] = l.course }
        notifyListeners("position", data: data)
    }

    public func locationManager(_ m: CLLocationManager, didFailWithError error: Error) {
        let code = (error as? CLError)?.code
        if code == .locationUnknown { return } // Transient: Core Location keeps trying.
        notifyListeners("error", data: ["code": code == .denied ? 1 : 2])
    }

    // MARK: - Speech

    public func speechSynthesizer(_ s: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
        if !s.isSpeaking { try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation) }
    }
}

/// The journey's Live Activity. Kept in its own class so the plugin's stored properties need no availability check.
@available(iOS 16.2, *)
final class LiveGuidance {
    private var activity: Activity<GuidanceAttributes>?
    private var last: GuidanceAttributes.ContentState?

    init() {
        // One journey at a time: end any left behind by a journey the app didn't get to close.
        for old in Activity<GuidanceAttributes>.activities {
            Task { await old.end(nil, dismissalPolicy: .immediate) }
        }
    }

    func show(_ state: GuidanceAttributes.ContentState, destination: String) {
        guard state != last else { return }
        last = state
        // Stale after two minutes without an update, so a stuck journey shows as stale, not as fact.
        let content = ActivityContent(state: state, staleDate: Date().addingTimeInterval(120))
        if let a = activity {
            Task { await a.update(content) }
            return
        }
        guard ActivityAuthorizationInfo().areActivitiesEnabled else { return }
        activity = try? Activity.request(attributes: GuidanceAttributes(destination: destination), content: content, pushType: nil)
    }

    func end(arrived: Bool) {
        guard let a = activity else { return }
        let final = last.map { ActivityContent(state: $0, staleDate: nil) }
        let policy: ActivityUIDismissalPolicy = arrived ? .after(Date().addingTimeInterval(120)) : .immediate
        Task { await a.end(final, dismissalPolicy: policy) }
        activity = nil
    }
}
