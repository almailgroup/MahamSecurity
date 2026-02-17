import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/theme/theme_bloc.dart';

class SecuritySaasAppTheme {
  final BuildContext context;

  SecuritySaasAppTheme(this.context);

  static const String defaultFontFamily = 'SF Pro';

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
        return const Color(0xFF008EFB);
    }
  }

  static ColorScheme _lightColorScheme(Color primaryColor) {
    return ColorScheme(
      brightness: Brightness.light,
      primary: primaryColor,
      onPrimary: const Color(0xFFFFFFFF),
      secondary: const Color(0xFFF2F4F7),
      onSecondary: const Color(0xFF667085),
      error: const Color(0xFFF1023B),
      onError: const Color(0xFFFFFFFF),
      surface: const Color(0xFFF5F8FF),
      onSurface: const Color(0xFF101828),
      onSecondaryContainer: const Color(0xffE1E6EF),
      surfaceContainerHighest: const Color(0xFFFFFFFF),
      surfaceContainer: const Color(0xffF1F3F9),
      onSurfaceVariant: const Color(0xFF101828),
      surfaceContainerHigh: const Color(0xff98A1B2),
      onPrimaryContainer: const Color(0xff475467),
      surfaceTint: Colors.transparent,
      onTertiary: const Color(0xFF000000),
    );
  }

  static ColorScheme _darkColorScheme(Color primaryColor) {
    return ColorScheme(
      brightness: Brightness.light,
      primary: primaryColor,
      onPrimary: const Color(0xFFFFFFFF),
      secondary: const Color(0xFFF2F4F7),
      onSecondary: const Color(0xFF667085),
      error: const Color(0xFFF1023B),
      onError: const Color(0xFFFFFFFF),
      surface: const Color(0xFF0D0D0D),
      onSurface: const Color(0xFFD7DFEF),
      onSecondaryContainer: const Color(0xffE1E6EF),
      surfaceContainerHighest: const Color(0xFF2D333E),
      surfaceContainer: const Color(0xffF1F3F9),
      onSurfaceVariant: const Color(0xFF101828),
      surfaceContainerHigh: const Color(0xff98A1B2),
      onPrimaryContainer: const Color(0xffD7DFEF),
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
      bottomSheetTheme: _bottomSheetThemeData(colorScheme),
      tooltipTheme: _tooltipTheme(colorScheme),
    );
  }

  TextTheme _textTheme(ColorScheme colorScheme) {
    return const TextTheme(
      displayLarge: TextStyle(fontSize: 40, fontWeight: FontWeight.w700, letterSpacing: -0.25, height: 1.2),
      displayMedium: TextStyle(fontSize: 36, fontWeight: FontWeight.w700, letterSpacing: 0.0, height: 1.2),
      displaySmall: TextStyle(fontSize: 32, fontWeight: FontWeight.w700, letterSpacing: 0.0, height: 1.2),
      headlineLarge: TextStyle(fontSize: 28, fontWeight: FontWeight.w700, letterSpacing: 0.0, height: 1.2),
      headlineMedium: TextStyle(fontSize: 24, fontWeight: FontWeight.w700, letterSpacing: 0.0, height: 1.2),
      headlineSmall: TextStyle(fontSize: 20, fontWeight: FontWeight.w600, letterSpacing: 0.0, height: 1.2),
      titleLarge: TextStyle(fontSize: 18, fontWeight: FontWeight.w600, letterSpacing: 0.0, height: 1.2),
      titleMedium: TextStyle(fontSize: 16, fontWeight: FontWeight.w600, letterSpacing: 0.15, height: 1.2),
      titleSmall: TextStyle(fontSize: 14, fontWeight: FontWeight.w500, letterSpacing: 0.1, height: 1.2),
      labelLarge: TextStyle(fontSize: 14, fontWeight: FontWeight.w600, letterSpacing: 0.1, height: 1.2),
      labelMedium: TextStyle(fontSize: 12, fontWeight: FontWeight.w500, letterSpacing: 0.5, height: 1.2),
      labelSmall: TextStyle(fontSize: 11, fontWeight: FontWeight.w500, letterSpacing: 0.5, height: 1.2),
      bodyLarge: TextStyle(fontSize: 16, fontWeight: FontWeight.w500, letterSpacing: 0.5, height: 1.5),
      bodyMedium: TextStyle(fontSize: 14, fontWeight: FontWeight.w400, letterSpacing: 0.25, height: 1.5),
      bodySmall: TextStyle(fontSize: 12, fontWeight: FontWeight.w400, letterSpacing: 0.4, height: 1.5),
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
      side: BorderSide(color: colorScheme.outline, width: 1),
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

  DatePickerThemeData _datePickerThemeData(ColorScheme colorScheme) {
    return DatePickerThemeData(
      shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.medium),
      headerBackgroundColor: colorScheme.primary,
      headerForegroundColor: colorScheme.onPrimary,
      backgroundColor: colorScheme.surfaceContainerHighest,
    );
  }

  TimePickerThemeData _timePickerThemeData(ColorScheme colorScheme) {
    return TimePickerThemeData(
      shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.medium),
      backgroundColor: colorScheme.surfaceContainerHighest,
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
