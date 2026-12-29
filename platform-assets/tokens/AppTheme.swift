import SwiftUI

/// Plan A Light Paper Edition v1.1.0: Warm Washi Paper Craft (摺摺小紙屋 · 淺色紙感版)
/// Add textures/washi-paper-tile.png & washi-card-tile.png to Assets.xcassets for tiled grain.
public enum OrigamiPaperHouseTheme {
    // MARK: - Icon
    public static let iconBg = Color(hex: 0xFBF0DD)
    public static let iconBgFoldShade = Color(hex: 0xF0DCBC)
    public static let iconFoxPrimary = Color(hex: 0xE8754A)
    public static let iconFoxShade = Color(hex: 0xD66037)
    public static let iconFoxDeep = Color(hex: 0xC85630)
    public static let iconFoxCream = Color(hex: 0xFFF9EE)
    public static let iconFoxInk = Color(hex: 0x3B281E)

    // MARK: - Surfaces (Light-only Washi Paper)
    public static let bgCanvas = Color(hex: 0xFAF4E8)
    public static let bgCard = Color(hex: 0xFFFDF7)
    public static let bgHero = Color(hex: 0xFFF8EC)
    public static let bgTint = Color(hex: 0xFBF0DD)
    public static let border = Color(hex: 0xE7D8C0)
    public static let heroDashed = Color(hex: 0xDD9A74)
    public static let tipBorder = Color(hex: 0xDFB775)

    // MARK: - Tactile Paper Craft Tokens
    public static let paperFoldHighlight = Color(hex: 0xFFFDF7)
    public static let paperFoldShadow = Color(hex: 0xE6D5BC)
    public static let paperDogEarBack = Color(hex: 0xEFE0C6)
    public static let paperDogEarTerracottaBack = Color(hex: 0xFBF0DD)
    public static let paperFiberTan = Color(hex: 0xC9AC85)
    public static let paperTapeHoney = Color(hex: 0xF2B84B, alpha: 0.42)
    public static let paperEdgeLip = Color(hex: 0xDFCBB0)

    // MARK: - Brand & Accents
    public static let primary = Color(hex: 0xE06D43)
    public static let primaryDeep = Color(hex: 0xC4532E)
    public static let primaryShadow = Color(hex: 0xB54A24)
    public static let onPrimary = Color.white
    public static let secondary = Color(hex: 0xF2B84B)
    public static let tertiary = Color(hex: 0x4F759B)

    // MARK: - Typography & Pills
    public static let ink = Color(hex: 0x3B281E)
    public static let inkMuted = Color(hex: 0x7C5E4B)
    public static let agePillBg = Color(hex: 0xF4E6CE)
    public static let agePillInk = Color(hex: 0x7C3F21)
    public static let prepPillBg = Color(hex: 0xFBE6D8)
    public static let prepPillInk = Color(hex: 0xA6421F)
    public static let tipInk = Color(hex: 0x7C4E1B)

    // MARK: - Bottom Navigation
    public static let bottomNavBg = Color(hex: 0xFFFDF7)
    public static let bottomNavActiveBg = Color(hex: 0xFCECE2)
    public static let bottomNavActiveInk = Color(hex: 0xC4532E)
    public static let bottomNavInactive = Color(hex: 0x7C5E4B)

    // MARK: - Origami Semantics
    public static let creaseValley = Color(hex: 0x4F759B)
    public static let creaseMountain = Color(hex: 0xC4532E)
    public static let creaseExisting = Color(hex: 0xB9A692)
    public static let paperFront = Color(hex: 0xE06D43)
    public static let paperBack = Color(hex: 0xFFF8EC)
    public static let arrowGuide = Color(hex: 0xF2B84B)
    public static let starBadge = Color(hex: 0xE8A838)

    // MARK: - Layout & Shadow Constants
    public static let cardRadius: CGFloat = 18
    public static let buttonRadius: CGFloat = 14
    public static let bottomNavRadius: CGFloat = 22
    public static let dogEarSize: CGFloat = 18
    public static let touchTargetMin: CGFloat = 48
    public static let stepControlMin: CGFloat = 52
    public static let borderWidth: CGFloat = 1.5
    public static let ctaShadowLipY: CGFloat = 4
}

/// Top-right folded paper dog-ear overlay.
public struct OrigamiDogEarCorner: View {
    public var size: CGFloat = OrigamiPaperHouseTheme.dogEarSize
    public var foldBackColor: Color = OrigamiPaperHouseTheme.paperDogEarBack
    public var canvasColor: Color = OrigamiPaperHouseTheme.bgCanvas

    public init(
        size: CGFloat = OrigamiPaperHouseTheme.dogEarSize,
        foldBackColor: Color = OrigamiPaperHouseTheme.paperDogEarBack,
        canvasColor: Color = OrigamiPaperHouseTheme.bgCanvas
    ) {
        self.size = size
        self.foldBackColor = foldBackColor
        self.canvasColor = canvasColor
    }

    public var body: some View {
        ZStack {
            Path { p in
                p.move(to: .zero)
                p.addLine(to: CGPoint(x: size, y: 0))
                p.addLine(to: CGPoint(x: size, y: size))
                p.closeSubpath()
            }
            .fill(canvasColor)

            Path { p in
                p.move(to: .zero)
                p.addLine(to: CGPoint(x: 0, y: size))
                p.addLine(to: CGPoint(x: size, y: size))
                p.closeSubpath()
            }
            .fill(foldBackColor)
            .shadow(color: Color.black.opacity(0.14), radius: 2, x: -1.5, y: 1.5)
        }
        .frame(width: size, height: size)
        .allowsHitTesting(false)
    }
}

public extension View {
    /// Tiled warm washi paper background using Assets.xcassets image "washi-paper-tile".
    func washiCanvasBackground(tileName: String = "washi-paper-tile") -> some View {
        self.background(
            ZStack {
                OrigamiPaperHouseTheme.bgCanvas
                Image(tileName)
                    .resizable(resizingMode: .tile)
            }
            .ignoresSafeArea()
        )
    }
}

private extension Color {
    init(hex: UInt32, alpha: Double = 1.0) {
        self.init(
            .sRGB,
            red: Double((hex >> 16) & 0xFF) / 255.0,
            green: Double((hex >> 8) & 0xFF) / 255.0,
            blue: Double(hex & 0xFF) / 255.0,
            opacity: alpha
        )
    }
}
