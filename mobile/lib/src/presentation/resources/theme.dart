import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/theme/theme_bloc.dart';

class SecuritySaasAppTheme {
  final BuildContext context;

  SecuritySaasAppTheme(this.context);

  /// Apple system font proxy for SF Pro Text. Resolved by iOS at runtime, so the
  /// font file is not bundled in the app.
  static const String defaultFontFamily = 'CupertinoSystemText';

  String get themeColor => BlocProvider.of<ThemeBloc>(context, listen: true).state.selectedThemeColor;

  Color getPrimaryColor(String key) {
    switch (key) {
      case 'themeGreen':
        return AppColors.themeGreen;
      case 'themeYellow':
        return AppColors.themeYellow;
      case 'themeRed':
        return AppColors.themeRed;
      case 'themeBlue':
      default:
        return AppColors.themeBlue;
    }
  }

  /// Readable label/icon color on primary-sized accent surfaces (e.g. light gray vs vivid blue swatches).
  static Color _onAccentForeground(Color accent) =>
      accent.computeLuminance() > 0.55 ? const Color(0xFF101828) : const Color(0xFFFFFFFF);

  /// Light accent colors (e.g. neutral #D3D3D3) read as "primary" in light mode but need a darker
  /// chrome tone in dark mode for contrast.
  static bool _isLightNeutralAccent(Color c) => c.computeLuminance() >= 0.45;

  static ColorScheme _lightColorScheme(Color primaryColor) {
    final bool neutral = _isLightNeutralAccent(primaryColor);
    final primary = neutral ? const Color(0xFF3D3D3D) : primaryColor;
    return ColorScheme(
      brightness: Brightness.light,
      primary: primary,
      onPrimary: _onAccentForeground(primary),
      secondary: const Color(0xFFFFFFFF),
      onSecondary: const Color(0xFF161616),
      error: const Color(0xFFF1023B),
      onError: const Color(0xFFFFFFFF),
      surface: const Color(0xFFDEDEDE),
      onSurface: const Color(0xFF161616),
      onSecondaryContainer: const Color(0xffE1E6EF),
      surfaceContainerHighest: const Color(0xFFFFFFFF),
      surfaceContainer: const Color(0xFFFFFFFF),
      onSurfaceVariant: const Color(0xFF5C5C5C),
      surfaceContainerHigh: const Color(0xFFE6E7EA),
      onPrimaryContainer: const Color(0xFF3D3D3D),
      outline: const Color(0xFFE6E7EA),
      outlineVariant: const Color(0xFFE6E7EA),
      surfaceTint: Colors.transparent,
      onTertiary: const Color(0xFF000000),
    );
  }

  static ColorScheme _darkColorScheme(Color primaryColor) {
    final bool neutral = _isLightNeutralAccent(primaryColor);
    final primary = neutral ? const Color(0xFF3D3D3D) : primaryColor;
    return ColorScheme(
      brightness: Brightness.dark,
      primary: primary,
      onPrimary: _onAccentForeground(primary),
      secondary: const Color(0xFFFFFFFF),
      onSecondary: const Color(0xFF101828),
      error: const Color(0xFFF1023B),
      onError: const Color(0xFFFFFFFF),
      surface: const Color(0xFF131313),
      onSurface: const Color(0xFFFFFFFF),
      onSecondaryContainer: const Color(0xFFB8B8B8),
      surfaceContainerHighest: const Color(0xFF000000),
      surfaceContainer: const Color(0xFF000000),
      onSurfaceVariant: const Color(0xFF9E9E9E),
      surfaceContainerHigh: const Color(0xFF1E1E1E),
      onPrimaryContainer: const Color(0xFFE8E8E8).applyOpacity(0.8),
      outline: const Color(0xFF7C7C7C),
      outlineVariant: const Color(0xFF2C2C2C),
      surfaceTint: Colors.transparent,
      onTertiary: const Color(0xFF000000),
    );
  }

  static StatusColor get statusColor {
    return const StatusColor(
      pending: Color(0xFFF5AF19),
      inProgress: Color(0xFFFF6B00),
      success: Color(0xFF00AA73),
      warning: Color(0xFF32ADE6),
    );
  }

  ThemeData get lightTheme => _getTheme(_lightColorScheme(getPrimaryColor(themeColor)));

  ThemeData get darkTheme => _getTheme(_darkColorScheme(getPrimaryColor(themeColor)));

  ThemeData _getTheme(ColorScheme colorScheme) {
    return ThemeData(
      colorScheme: colorScheme,
      fontFamily: defaultFontFamily,
      visualDensity: VisualDensity.standard,
      materialTapTargetSize: MaterialTapTargetSize.padded,
      extensions: {statusColor},
      splashFactory: NoSplash.splashFactory,
      shadowColor: colorScheme.shadow,
      hintColor: colorScheme.onSurfaceVariant,
      disabledColor: colorScheme.onSurface.withAlpha(100),
      highlightColor: Colors.transparent,
      hoverColor: Colors.transparent,
      focusColor: Colors.transparent,
      splashColor: Colors.transparent,
      canvasColor: colorScheme.surface,
      textTheme: _textTheme(colorScheme),
      scaffoldBackgroundColor: colorScheme.surface,
      elevatedButtonTheme: ElevatedButtonThemeData(style: ElevatedButtonDefaultStyle(colorScheme)),
      outlinedButtonTheme: OutlinedButtonThemeData(style: OutlinedButtonDefaultStyle(colorScheme)),
      textButtonTheme: TextButtonThemeData(style: TextButtonDefaultStyle(colorScheme)),
      dividerTheme: DividerThemeData(color: colorScheme.outlineVariant, space: 1, thickness: 1),
      inputDecorationTheme: _inputDecorationTheme(colorScheme),
      checkboxTheme: _checkboxThemeData(colorScheme),
      radioTheme: _radioThemeData(colorScheme),
      cardTheme: _cardTheme(colorScheme),
      floatingActionButtonTheme: _floatingActionButtonTheme(colorScheme),
      dialogTheme: _dialogTheme(colorScheme),
      listTileTheme: _listTileThemeData(colorScheme),
      expansionTileTheme: _expansionTileThemeData(colorScheme),
      datePickerTheme: _datePickerThemeData(colorScheme),
      timePickerTheme: _timePickerThemeData(colorScheme),
      tabBarTheme: _tabBarThemeData(colorScheme),
      bottomSheetTheme: _bottomSheetThemeData(colorScheme),
      tooltipTheme: _tooltipTheme(colorScheme),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: colorScheme.surfaceContainerHighest,
        indicatorColor: colorScheme.primary.withValues(alpha: 0.24),
        surfaceTintColor: Colors.transparent,
        labelTextStyle: WidgetStatePropertyAll(
          TextStyle(color: colorScheme.onSurfaceVariant, fontFamily: defaultFontFamily, fontSize: 12),
        ),
        iconTheme: WidgetStatePropertyAll(IconThemeData(color: colorScheme.onSurfaceVariant)),
      ),
    );
  }

  TextTheme _textTheme(ColorScheme colorScheme) {
    final primaryTextColor = colorScheme.onSurface;
    final secondaryTextColor = colorScheme.onSurfaceVariant;
    return TextTheme(
      displayLarge: TextStyle(
        fontSize: 40,
        fontWeight: FontWeight.w700,
        letterSpacing: -0.25,
        height: 1.2,
        color: primaryTextColor,
      ),
      displayMedium: TextStyle(
        fontSize: 36,
        fontWeight: FontWeight.w700,
        letterSpacing: 0.0,
        height: 1.2,
        color: primaryTextColor,
      ),
      displaySmall: TextStyle(
        fontSize: 32,
        fontWeight: FontWeight.w700,
        letterSpacing: 0.0,
        height: 1.2,
        color: primaryTextColor,
      ),
      headlineLarge: TextStyle(
        fontSize: 28,
        fontWeight: FontWeight.w700,
        letterSpacing: 0.0,
        height: 1.2,
        color: primaryTextColor,
      ),
      headlineMedium: TextStyle(
        fontSize: 24,
        fontWeight: FontWeight.w700,
        letterSpacing: 0.0,
        height: 1.2,
        color: primaryTextColor,
      ),
      headlineSmall: TextStyle(
        fontSize: 20,
        fontWeight: FontWeight.w600,
        letterSpacing: 0.0,
        height: 1.2,
        color: primaryTextColor,
      ),
      titleLarge: TextStyle(
        fontSize: 18,
        fontWeight: FontWeight.w600,
        letterSpacing: 0.0,
        height: 1.2,
        color: primaryTextColor,
      ),
      titleMedium: TextStyle(
        fontSize: 16,
        fontWeight: FontWeight.w600,
        letterSpacing: 0.15,
        height: 1.2,
        color: primaryTextColor,
      ),
      titleSmall: TextStyle(
        fontSize: 14,
        fontWeight: FontWeight.w500,
        letterSpacing: 0.1,
        height: 1.2,
        color: primaryTextColor,
      ),
      labelLarge: TextStyle(
        fontSize: 14,
        fontWeight: FontWeight.w600,
        letterSpacing: 0.1,
        height: 1.2,
        color: secondaryTextColor,
      ),
      labelMedium: TextStyle(
        fontSize: 12,
        fontWeight: FontWeight.w500,
        letterSpacing: 0.5,
        height: 1.2,
        color: secondaryTextColor,
      ),
      labelSmall: TextStyle(
        fontSize: 11,
        fontWeight: FontWeight.w500,
        letterSpacing: 0.5,
        height: 1.2,
        color: secondaryTextColor,
      ),
      bodyLarge: TextStyle(
        fontSize: 16,
        fontWeight: FontWeight.w500,
        letterSpacing: 0.5,
        height: 1.5,
        color: secondaryTextColor,
      ),
      bodyMedium: TextStyle(
        fontSize: 14,
        fontWeight: FontWeight.w400,
        letterSpacing: 0.25,
        height: 1.5,
        color: secondaryTextColor,
      ),
      bodySmall: TextStyle(
        fontSize: 12,
        fontWeight: FontWeight.w400,
        letterSpacing: 0.4,
        height: 1.5,
        color: secondaryTextColor,
      ),
    );
  }

  CardThemeData _cardTheme(ColorScheme colorScheme) {
    return CardThemeData(elevation: 8, margin: EdgeInsets.zero, color: colorScheme.surfaceContainer);
  }

  InputDecorationTheme _inputDecorationTheme(ColorScheme colorScheme) {
    final border = WidgetStateInputBorder.resolveWith((states) {
      const defaultBorder = OutlineInputBorder(borderRadius: ShapeBorderRadius.small, borderSide: BorderSide.none);

      if (states.contains(WidgetState.error)) {
        if (states.contains(WidgetState.hovered)) {
          return defaultBorder.copyWith(borderSide: BorderSide(color: colorScheme.errorContainer, width: 2.0));
        }
        if (states.contains(WidgetState.focused)) {
          return defaultBorder.copyWith(borderSide: BorderSide(color: colorScheme.error, width: 2.0));
        }
        return defaultBorder.copyWith(borderSide: BorderSide(color: colorScheme.error));
      }
      if (states.contains(WidgetState.hovered)) {
        return defaultBorder.copyWith(borderSide: BorderSide(color: colorScheme.primaryContainer, width: 2.0));
      }
      if (states.contains(WidgetState.focused)) {
        return defaultBorder.copyWith(borderSide: BorderSide(color: colorScheme.primary, width: 2.0));
      }
      return defaultBorder;
    });

    final iconColor = WidgetStateColor.resolveWith((states) {
      if (states.contains(WidgetState.error)) return colorScheme.error;
      if (states.contains(WidgetState.focused)) return colorScheme.primary;
      return colorScheme.onSurface;
    });

    final fillColor = WidgetStateColor.resolveWith((states) {
      if (states.contains(WidgetState.disabled)) {
        return colorScheme.onSurface.withValues(alpha: 0.1);
      }
      return colorScheme.surfaceContainerHighest;
    });

    return InputDecorationTheme(
      constraints: LayoutConstraints.formField,
      contentPadding: const EdgeInsets.all(Spacing.normal),
      hintStyle: TextStyle(fontSize: 14, color: colorScheme.onPrimaryContainer),
      border: border,
      errorMaxLines: 3,
      helperMaxLines: 3,
      suffixIconColor: iconColor,
      prefixIconColor: iconColor,
      floatingLabelBehavior: FloatingLabelBehavior.always,
      fillColor: fillColor,
      filled: true,
    );
  }

  CheckboxThemeData _checkboxThemeData(ColorScheme colorScheme) {
    return CheckboxThemeData(
      shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.xSmall),
      side: BorderSide(color: colorScheme.onPrimaryContainer, width: 1.5),
      fillColor: WidgetStateProperty.resolveWith((states) {
        if (states.contains(WidgetState.disabled)) {
          return colorScheme.onSurface.withValues(alpha: 0.12);
        }
        if (states.contains(WidgetState.selected)) {
          return colorScheme.primary;
        }
        return Colors.transparent;
      }),
      checkColor: WidgetStatePropertyAll(colorScheme.onPrimary),
      splashRadius: 24,
    );
  }

  RadioThemeData _radioThemeData(ColorScheme colorScheme) {
    return RadioThemeData(splashRadius: 24, fillColor: WidgetStatePropertyAll(colorScheme.primary));
  }

  FloatingActionButtonThemeData _floatingActionButtonTheme(ColorScheme colorScheme) {
    return const FloatingActionButtonThemeData(shape: CircleBorder());
  }

  DialogThemeData _dialogTheme(ColorScheme colorScheme) {
    return DialogThemeData(
      clipBehavior: Clip.antiAlias,
      shape: Shapes.normal.copyWith(side: BorderSide(color: colorScheme.outlineVariant)),
      backgroundColor: colorScheme.surfaceContainerLow,
      insetPadding: const EdgeInsets.symmetric(vertical: Spacing.xLarge, horizontal: Spacing.xxLarge),
    );
  }

  ListTileThemeData _listTileThemeData(ColorScheme colorScheme) {
    return ListTileThemeData(
      contentPadding: const EdgeInsetsDirectional.symmetric(horizontal: Spacing.normal),
      selectedTileColor: colorScheme.primary,
      selectedColor: colorScheme.onPrimary,
    );
  }

  ExpansionTileThemeData _expansionTileThemeData(ColorScheme colorScheme) {
    return const ExpansionTileThemeData(
      clipBehavior: Clip.antiAlias,
      childrenPadding: EdgeInsetsDirectional.fromSTEB(Spacing.normal, Spacing.small, Spacing.normal, Spacing.normal),
      shape: RoundedRectangleBorder(),
      collapsedShape: RoundedRectangleBorder(),
    );
  }

  ButtonStyle _dialogButtonStyle(ColorScheme colorScheme) {
    return ButtonStyle(
      foregroundColor: WidgetStateProperty.resolveWith<Color?>((states) {
        if (states.contains(WidgetState.disabled)) {
          return colorScheme.onPrimaryContainer;
        }
        return colorScheme.brightness == Brightness.dark ? Colors.white : colorScheme.onPrimaryContainer;
      }),
    );
  }

  DatePickerThemeData _datePickerThemeData(ColorScheme colorScheme) {
    final btnStyle = _dialogButtonStyle(colorScheme);
    return DatePickerThemeData(
      shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.medium),
      headerBackgroundColor: colorScheme.primary,
      headerForegroundColor: colorScheme.onPrimary,
      backgroundColor: colorScheme.outlineVariant,
      cancelButtonStyle: btnStyle,
      confirmButtonStyle: btnStyle,
      todayBorder: BorderSide(color: colorScheme.primary),
      todayForegroundColor: WidgetStateProperty.resolveWith<Color?>((states) {
        if (states.contains(WidgetState.selected)) {
          return colorScheme.onPrimary;
        }
        return colorScheme.primary;
      }),
    );
  }

  TabBarThemeData _tabBarThemeData(ColorScheme colorScheme) {
    final isDark = colorScheme.brightness == Brightness.dark;
    return TabBarThemeData(
      labelColor: isDark ? Colors.white : colorScheme.onSurface,
      unselectedLabelColor: isDark ? Colors.white.withValues(alpha: 0.6) : colorScheme.onSurface.withValues(alpha: 0.6),
      indicatorColor: isDark && _isLightNeutralAccent(getPrimaryColor(themeColor))
          ? getPrimaryColor(themeColor)
          : colorScheme.primary,
      indicatorSize: TabBarIndicatorSize.tab,
      dividerColor: Colors.transparent,
      labelStyle: const TextStyle(fontWeight: FontWeight.w600, fontSize: 14, fontFamily: defaultFontFamily),
      unselectedLabelStyle: const TextStyle(fontWeight: FontWeight.w500, fontSize: 14, fontFamily: defaultFontFamily),
    );
  }

  TimePickerThemeData _timePickerThemeData(ColorScheme colorScheme) {
    final isDark = colorScheme.brightness == Brightness.dark;
    final btnStyle = _dialogButtonStyle(colorScheme);
    return TimePickerThemeData(
      shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.medium),
      backgroundColor: isDark ? const Color(0xFF1E1E1E) : colorScheme.surfaceContainerHighest,
      cancelButtonStyle: btnStyle,
      confirmButtonStyle: btnStyle,
      hourMinuteColor: WidgetStateColor.resolveWith((states) {
        if (states.contains(WidgetState.selected)) {
          return colorScheme.primary.withValues(alpha: 0.12);
        }
        return isDark ? const Color(0xFF2C2C2C) : const Color(0xFFF3F3F3);
      }),
      hourMinuteTextColor: WidgetStateColor.resolveWith((states) {
        if (states.contains(WidgetState.selected)) {
          return isDark ? Colors.white : colorScheme.onSurface;
        }
        return isDark ? Colors.white.withValues(alpha: 0.6) : colorScheme.onSurfaceVariant;
      }),
      dayPeriodColor: WidgetStateColor.resolveWith((states) {
        if (states.contains(WidgetState.selected)) {
          return colorScheme.primary.withValues(alpha: 0.12);
        }
        return Colors.transparent;
      }),
      dayPeriodTextColor: WidgetStateColor.resolveWith((states) {
        if (states.contains(WidgetState.selected)) {
          return isDark ? Colors.white : colorScheme.primary;
        }
        return isDark ? Colors.white.withValues(alpha: 0.6) : colorScheme.onSurfaceVariant;
      }),
      dayPeriodBorderSide: BorderSide(color: isDark ? const Color(0xFF444444) : const Color(0xFFCCCCCC)),
      dialBackgroundColor: isDark ? const Color(0xFF2C2C2C) : const Color(0xFFF3F3F3),
      dialHandColor: colorScheme.primary,
      dialTextColor: WidgetStateColor.resolveWith((states) {
        if (states.contains(WidgetState.selected)) {
          return Colors.white;
        }
        return isDark ? Colors.white : colorScheme.onSurface;
      }),
      entryModeIconColor: isDark ? Colors.white : colorScheme.onSurface,
    );
  }

  BottomSheetThemeData _bottomSheetThemeData(ColorScheme colorScheme) {
    return const BottomSheetThemeData(
      clipBehavior: Clip.antiAlias,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: RadiusValues.normal)),
      dragHandleSize: Size(64, 4),
    );
  }

  TooltipThemeData _tooltipTheme(ColorScheme colorScheme) {
    return TooltipThemeData(
      margin: const EdgeInsets.symmetric(horizontal: Spacing.normal),
      decoration: ShapeDecoration(
        shape: RoundedRectangleBorder(
          borderRadius: ShapeBorderRadius.small,
          side: BorderSide(color: colorScheme.outlineVariant),
        ),
        color: Color.alphaBlend(colorScheme.inverseSurface.withAlpha(50), colorScheme.surfaceContainerHighest),
      ),
      textStyle: const TextStyle(fontSize: 12, fontWeight: FontWeight.w400, fontFamily: defaultFontFamily),
      preferBelow: true,
      padding: const EdgeInsets.symmetric(vertical: Spacing.small, horizontal: Spacing.medium),
    );
  }
}
