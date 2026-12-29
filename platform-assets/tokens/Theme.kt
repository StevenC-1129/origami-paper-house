package com.example.origami.ui.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.Shader
import androidx.compose.ui.graphics.ShaderBrush
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

/**
 * Plan A Light Paper Edition v1.1.0: Warm Washi Paper Craft (摺摺小紙屋 · 淺色紙感版)
 * - Load res/drawable-nodpi/washi_paper_tile.png (from textures/washi-paper-tile.png)
 *   as an ImageShader(TileMode.Repeated, TileMode.Repeated) for authentic washi tooth.
 * - Minimum touch targets: 48.dp (step controls >= 52.dp). Zero timer / penalty semantics.
 */
object OrigamiPaperHouseTokens {
    // Icon
    val IconBg = Color(0xFFFBF0DD)
    val IconBgFoldShade = Color(0xFFF0DCBC)
    val IconFoxPrimary = Color(0xFFE8754A)
    val IconFoxShade = Color(0xFFD66037)
    val IconFoxDeep = Color(0xFFC85630)
    val IconFoxCream = Color(0xFFFFF9EE)
    val IconFoxInk = Color(0xFF3B281E)

    // Surfaces (Light-only Washi Paper)
    val BgCanvas = Color(0xFFFAF4E8)
    val BgCard = Color(0xFFFFFDF7)
    val BgHero = Color(0xFFFFF8EC)
    val BgTint = Color(0xFFFBF0DD)
    val Border = Color(0xFFE7D8C0)
    val HeroDashed = Color(0xFFDD9A74)
    val TipBorder = Color(0xFFDFB775)

    // Tactile Paper Craft Tokens
    val PaperFoldHighlight = Color(0xFFFFFDF7)
    val PaperFoldShadow = Color(0xFFE6D5BC)
    val PaperDogEarBack = Color(0xFFEFE0C6)
    val PaperDogEarTerracottaBack = Color(0xFFFBF0DD)
    val PaperFiberTan = Color(0xFFC9AC85)
    val PaperTapeHoney = Color(0x6BF2B84B)
    val PaperEdgeLip = Color(0xFFDFCBB0)

    // Brand & Accents
    val Primary = Color(0xFFE06D43)
    val PrimaryDeep = Color(0xFFC4532E)
    val PrimaryShadow = Color(0xFFB54A24)
    val OnPrimary = Color(0xFFFFFFFF)
    val Secondary = Color(0xFFF2B84B)
    val Tertiary = Color(0xFF4F759B)

    // Typography & Pills
    val Ink = Color(0xFF3B281E)
    val InkMuted = Color(0xFF7C5E4B)
    val AgePillBg = Color(0xFFF4E6CE)
    val AgePillInk = Color(0xFF7C3F21)
    val PrepPillBg = Color(0xFFFBE6D8)
    val PrepPillInk = Color(0xFFA6421F)
    val TipInk = Color(0xFF7C4E1B)

    // Bottom Navigation
    val BottomNavBg = Color(0xFFFFFDF7)
    val BottomNavActiveBg = Color(0xFFFCECE2)
    val BottomNavActiveInk = Color(0xFFC4532E)
    val BottomNavInactive = Color(0xFF7C5E4B)

    // Origami Semantics
    val CreaseValley = Color(0xFF4F759B)
    val CreaseMountain = Color(0xFFC4532E)
    val CreaseExisting = Color(0xFFB9A692)
    val PaperFront = Color(0xFFE06D43)
    val PaperBack = Color(0xFFFFF8EC)
    val ArrowGuide = Color(0xFFF2B84B)
    val StarBadge = Color(0xFFE8A838)

    // Shape & Layout Floors
    val BorderWidth = 1.5.dp
    val CardRadius = 18.dp
    val ButtonRadius = 14.dp
    val BottomNavRadius = 22.dp
    val DogEarSize = 18.dp
    val WashiTapeHeight = 14.dp
    val TouchTargetMin = 48.dp
    val StepControlMin = 52.dp
    val CtaShadowLip = 4.dp
}

/** Repeat a seamless washi paper PNG tile (ImageShader with TileMode.Repeated) behind content. */
fun Modifier.washiPaperOverlay(tileShader: Shader, alpha: Float = 1f): Modifier = this.drawBehind {
    drawRect(brush = ShaderBrush(tileShader), alpha = alpha)
}

/** Draw an authentic folded top-right dog-ear corner (revealing underside paper color). */
fun Modifier.origamiDogEar(
    cornerSize: Dp = OrigamiPaperHouseTokens.DogEarSize,
    foldBackColor: Color = OrigamiPaperHouseTokens.PaperDogEarBack,
    canvasColor: Color = OrigamiPaperHouseTokens.BgCanvas,
): Modifier = this.drawWithContent {
    drawContent()
    val s = cornerSize.toPx()
    val w = size.width
    val cut = Path().apply {
        moveTo(w - s, 0f)
        lineTo(w, 0f)
        lineTo(w, s)
        close()
    }
    val flap = Path().apply {
        moveTo(w - s, 0f)
        lineTo(w - s, s)
        lineTo(w, s)
        close()
    }
    val shadow = Path().apply {
        moveTo(w - s - 2f, s + 2f)
        lineTo(w - s, s)
        lineTo(w, s + 4f)
        close()
    }
    drawPath(cut, color = canvasColor)
    drawPath(shadow, color = Color(0x26664426))
    drawPath(flap, color = foldBackColor)
    drawLine(
        color = Color(0x55FFFFFF),
        start = Offset(w - s, 0f),
        end = Offset(w, s),
        strokeWidth = 1.5f,
    )
}

private val PaperHouseColorScheme = lightColorScheme(
    primary = OrigamiPaperHouseTokens.Primary,
    onPrimary = OrigamiPaperHouseTokens.OnPrimary,
    primaryContainer = OrigamiPaperHouseTokens.BottomNavActiveBg,
    onPrimaryContainer = OrigamiPaperHouseTokens.PrimaryDeep,
    secondary = OrigamiPaperHouseTokens.Secondary,
    onSecondary = OrigamiPaperHouseTokens.Ink,
    tertiary = OrigamiPaperHouseTokens.Tertiary,
    onTertiary = Color.White,
    background = OrigamiPaperHouseTokens.BgCanvas,
    onBackground = OrigamiPaperHouseTokens.Ink,
    surface = OrigamiPaperHouseTokens.BgCard,
    onSurface = OrigamiPaperHouseTokens.Ink,
    surfaceVariant = OrigamiPaperHouseTokens.BgTint,
    onSurfaceVariant = OrigamiPaperHouseTokens.InkMuted,
    outline = OrigamiPaperHouseTokens.Border,
)

private val PaperHouseShapes = Shapes(
    small = RoundedCornerShape(OrigamiPaperHouseTokens.ButtonRadius),
    medium = RoundedCornerShape(OrigamiPaperHouseTokens.CardRadius),
    large = RoundedCornerShape(OrigamiPaperHouseTokens.BottomNavRadius),
)

@Composable
fun OrigamiPaperHouseTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = PaperHouseColorScheme,
        shapes = PaperHouseShapes,
        content = content,
    )
}
