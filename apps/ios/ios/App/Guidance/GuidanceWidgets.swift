import ActivityKit
import SwiftUI
import WidgetKit

/// The Guidance extension (FEAT-109, D-124): the journey on the lock screen and in the Dynamic Island.
/// Big turn figure and distance first, as on the app's navigation screen (D-036); a hazard coming up
/// in the caution colour with its word, never colour alone.
@main
struct GuidanceWidgets: WidgetBundle {
    var body: some Widget {
        GuidanceLiveActivity()
    }
}

/// The app's ink and caution colours, lighter in dark mode so each keeps at least 4.5:1 on its background.
private func adaptive(light: UInt32, dark: UInt32) -> Color {
    func ui(_ hex: UInt32) -> UIColor {
        UIColor(red: CGFloat((hex >> 16) & 0xff) / 255, green: CGFloat((hex >> 8) & 0xff) / 255, blue: CGFloat(hex & 0xff) / 255, alpha: 1)
    }
    return Color(UIColor { $0.userInterfaceStyle == .dark ? ui(dark) : ui(light) })
}

private let ink = adaptive(light: 0x1d5b86, dark: 0x86bce2)
private let caution = adaptive(light: 0x9a4a00, dark: 0xffb340)

struct GuidanceLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: GuidanceAttributes.self) { context in
            LockScreenView(state: context.state, destination: context.attributes.destination, stale: context.isStale)
                .activityBackgroundTint(Color(.systemBackground))
                .activitySystemActionForegroundColor(ink)
        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Image(systemName: context.state.symbol)
                        .font(.system(size: 34, weight: .bold))
                        .accessibilityHidden(true)
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Text(context.state.arrived ? "" : context.state.distance)
                        .font(.title2.bold().monospacedDigit())
                }
                DynamicIslandExpandedRegion(.center) {
                    Text(context.state.arrived ? "You've arrived" : context.state.instruction)
                        .font(.headline)
                        .lineLimit(2)
                }
                DynamicIslandExpandedRegion(.bottom) {
                    if let h = context.state.hazard, !context.state.arrived {
                        Label(h, systemImage: "exclamationmark.triangle.fill")
                            .font(.subheadline.bold())
                            .foregroundStyle(caution)
                            .lineLimit(1)
                    } else {
                        Text("Arrive \(context.state.eta) / \(context.state.remaining) to go")
                            .font(.subheadline)
                            .foregroundStyle(.secondary)
                    }
                }
            } compactLeading: {
                Image(systemName: context.state.hazard == nil ? context.state.symbol : "exclamationmark.triangle.fill")
                    .foregroundStyle(context.state.hazard == nil ? Color.primary : caution)
            } compactTrailing: {
                Text(context.state.arrived ? "Here" : context.state.distance)
                    .monospacedDigit()
            } minimal: {
                Image(systemName: context.state.symbol)
            }
            .keylineTint(ink)
        }
    }
}

struct LockScreenView: View {
    let state: GuidanceAttributes.ContentState
    let destination: String
    let stale: Bool

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(alignment: .center, spacing: 12) {
                Image(systemName: state.arrived ? "flag.checkered" : state.symbol)
                    .font(.system(size: 40, weight: .bold))
                    .foregroundStyle(ink)
                    .frame(width: 48)
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 2) {
                    if state.arrived {
                        Text("You've arrived").font(.title2.bold())
                    } else {
                        Text(state.distance).font(.title.bold().monospacedDigit())
                        Text(state.instruction).font(.headline).lineLimit(2)
                    }
                }
                Spacer(minLength: 0)
            }
            if let h = state.hazard, !state.arrived {
                Label(h, systemImage: "exclamationmark.triangle.fill")
                    .font(.subheadline.bold())
                    .foregroundStyle(caution)
                    .lineLimit(2)
            }
            Text(stale ? "Open Causewayside to update" : "To \(destination) / arrive \(state.eta) / \(state.remaining)")
                .font(.footnote)
                .foregroundStyle(.secondary)
                .lineLimit(1)
        }
        .padding(16)
    }
}
