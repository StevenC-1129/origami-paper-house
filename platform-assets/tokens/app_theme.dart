import 'package:flutter/material.dart';

/// Plan A Light Paper Edition v1.1.0: Warm Washi Paper Craft (摺摺小紙屋 · 淺色紙感版)
/// Register textures/washi-paper-tile.png & textures/washi-card-tile.png in pubspec.yaml.
class OrigamiPaperHouseTheme {
  // Icon
  static const Color iconBg = Color(0xFFFBF0DD);
  static const Color iconBgFoldShade = Color(0xFFF0DCBC);
  static const Color iconFoxPrimary = Color(0xFFE8754A);
  static const Color iconFoxShade = Color(0xFFD66037);
  static const Color iconFoxDeep = Color(0xFFC85630);
  static const Color iconFoxCream = Color(0xFFFFF9EE);
  static const Color iconFoxInk = Color(0xFF3B281E);

  // Surfaces (Light-only Washi Paper)
  static const Color bgCanvas = Color(0xFFFAF4E8);
  static const Color bgCard = Color(0xFFFFFDF7);
  static const Color bgHero = Color(0xFFFFF8EC);
  static const Color bgTint = Color(0xFFFBF0DD);
  static const Color border = Color(0xFFE7D8C0);
  static const Color heroDashed = Color(0xFFDD9A74);
  static const Color tipBorder = Color(0xFFDFB775);

  // Tactile Paper Craft Tokens
  static const Color paperFoldHighlight = Color(0xFFFFFDF7);
  static const Color paperFoldShadow = Color(0xFFE6D5BC);
  static const Color paperDogEarBack = Color(0xFFEFE0C6);
  static const Color paperDogEarTerracottaBack = Color(0xFFFBF0DD);
  static const Color paperFiberTan = Color(0xFFC9AC85);
  static const Color paperTapeHoney = Color(0x6BF2B84B);
  static const Color paperEdgeLip = Color(0xFFDFCBB0);

  // Brand & Accents
  static const Color primary = Color(0xFFE06D43);
  static const Color primaryDeep = Color(0xFFC4532E);
  static const Color primaryShadow = Color(0xFFB54A24);
  static const Color onPrimary = Color(0xFFFFFFFF);
  static const Color secondary = Color(0xFFF2B84B);
  static const Color tertiary = Color(0xFF4F759B);

  // Typography & Pills
  static const Color ink = Color(0xFF3B281E);
  static const Color inkMuted = Color(0xFF7C5E4B);
  static const Color agePillBg = Color(0xFFF4E6CE);
  static const Color agePillInk = Color(0xFF7C3F21);
  static const Color prepPillBg = Color(0xFFFBE6D8);
  static const Color prepPillInk = Color(0xFFA6421F);
  static const Color tipInk = Color(0xFF7C4E1B);

  // Bottom Navigation
  static const Color bottomNavBg = Color(0xFFFFFDF7);
  static const Color bottomNavActiveBg = Color(0xFFFCECE2);
  static const Color bottomNavActiveInk = Color(0xFFC4532E);
  static const Color bottomNavInactive = Color(0xFF7C5E4B);

  // Origami Semantics
  static const Color creaseValley = Color(0xFF4F759B);
  static const Color creaseMountain = Color(0xFFC4532E);
  static const Color creaseExisting = Color(0xFFB9A692);
  static const Color paperFront = Color(0xFFE06D43);
  static const Color paperBack = Color(0xFFFFF8EC);
  static const Color arrowGuide = Color(0xFFF2B84B);
  static const Color starBadge = Color(0xFFE8A838);

  // Dimensions
  static const double borderWidth = 1.5;
  static const double cardRadius = 18.0;
  static const double buttonRadius = 14.0;
  static const double bottomNavRadius = 22.0;
  static const double dogEarSize = 18.0;
  static const double touchTargetMin = 48.0;
  static const double stepControlMin = 52.0;

  // Lifted Paper Shadows
  static const List<BoxShadow> cardShadow = [
    BoxShadow(color: Color(0x145C3A1E), offset: Offset(0, 2), blurRadius: 3),
    BoxShadow(color: Color(0x1C6C4624), offset: Offset(0, 8), blurRadius: 18),
  ];
  static const List<BoxShadow> ctaShadow = [
    BoxShadow(color: primaryShadow, offset: Offset(0, 4), blurRadius: 0),
    BoxShadow(color: Color(0x38823A18), offset: Offset(0, 7), blurRadius: 14),
  ];
  static const List<BoxShadow> bottomNavShadow = [
    BoxShadow(color: Color(0x26664426), offset: Offset(0, 8), blurRadius: 22),
  ];

  static BoxDecoration washiCanvasDecoration(ImageProvider tile) {
    return BoxDecoration(
      color: bgCanvas,
      image: DecorationImage(image: tile, repeat: ImageRepeat.repeat),
    );
  }

  static BoxDecoration washiCardDecoration({ImageProvider? tile, bool dogEar = false}) {
    return BoxDecoration(
      color: bgCard,
      image: tile == null ? null : DecorationImage(image: tile, repeat: ImageRepeat.repeat),
      border: Border.all(color: border, width: borderWidth),
      borderRadius: dogEar
          ? const BorderRadius.only(
              topLeft: Radius.circular(cardRadius),
              topRight: Radius.circular(2),
              bottomLeft: Radius.circular(cardRadius),
              bottomRight: Radius.circular(cardRadius),
            )
          : BorderRadius.circular(cardRadius),
      boxShadow: cardShadow,
    );
  }

  static BoxDecoration origamiTerracottaCardDecoration({ImageProvider? tile}) {
    return BoxDecoration(
      gradient: const LinearGradient(
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
        colors: [Color(0xFFE8764C), primary, Color(0xFFD45F36)],
      ),
      image: tile == null ? null : DecorationImage(image: tile, repeat: ImageRepeat.repeat),
      border: Border.all(color: primaryDeep, width: borderWidth),
      borderRadius: const BorderRadius.only(
        topLeft: Radius.circular(cardRadius),
        topRight: Radius.circular(2),
        bottomLeft: Radius.circular(cardRadius),
        bottomRight: Radius.circular(cardRadius),
      ),
      boxShadow: cardShadow,
    );
  }

  static ThemeData buildThemeData() {
    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.light,
      scaffoldBackgroundColor: bgCanvas,
      colorScheme: const ColorScheme.light(
        primary: primary,
        onPrimary: onPrimary,
        primaryContainer: bottomNavActiveBg,
        onPrimaryContainer: primaryDeep,
        secondary: secondary,
        onSecondary: ink,
        tertiary: tertiary,
        onTertiary: Colors.white,
        surface: bgCard,
        onSurface: ink,
        outline: border,
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: primary,
          foregroundColor: onPrimary,
          minimumSize: const Size(touchTargetMin, touchTargetMin),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(buttonRadius),
          ),
          elevation: 0,
        ),
      ),
    );
  }
}

/// Folded paper dog-ear corner painter for Stack/Positioned top-right overlay.
class OrigamiDogEarPainter extends CustomPainter {
  final Color foldBackColor;
  final Color canvasColor;
  const OrigamiDogEarPainter({
    this.foldBackColor = OrigamiPaperHouseTheme.paperDogEarBack,
    this.canvasColor = OrigamiPaperHouseTheme.bgCanvas,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final s = size.width;
    final cut = Path()
      ..moveTo(0, 0)
      ..lineTo(s, 0)
      ..lineTo(s, s)
      ..close();
    final flap = Path()
      ..moveTo(0, 0)
      ..lineTo(0, s)
      ..lineTo(s, s)
      ..close();
    final shadow = Path()
      ..moveTo(-2, s + 2)
      ..lineTo(0, s)
      ..lineTo(s, s + 4)
      ..close();
    canvas.drawPath(cut, Paint()..color = canvasColor);
    canvas.drawPath(shadow, Paint()..color = const Color(0x26664426));
    canvas.drawPath(flap, Paint()..color = foldBackColor);
  }

  @override
  bool shouldRepaint(covariant OrigamiDogEarPainter oldDelegate) =>
      oldDelegate.foldBackColor != foldBackColor || oldDelegate.canvasColor != canvasColor;
}
