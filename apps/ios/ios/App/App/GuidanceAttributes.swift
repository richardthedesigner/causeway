import ActivityKit
import Foundation

/// What the lock screen and the Dynamic Island show during a journey (FEAT-109, D-124).
/// Compiled into both the app and the Guidance widget extension, so the two agree on the shape.
@available(iOS 16.1, *)
struct GuidanceAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        /// The next instruction, as the app shows it: "Turn left onto Cockburn Street".
        var instruction: String
        /// How far to it, already formatted in the person's unit: "120 m".
        var distance: String
        /// An SF Symbol for the turn: arrow.turn.up.left, arrow.up, flag.checkered, tram.
        var symbol: String
        /// A barrier or hazard coming up, in words, or nil.
        var hazard: String?
        /// Distance left and arrival time, formatted: "1.2 km", "14:32".
        var remaining: String
        var eta: String
        var arrived: Bool
    }

    /// Where the journey ends: "Waverley Station".
    var destination: String
}
