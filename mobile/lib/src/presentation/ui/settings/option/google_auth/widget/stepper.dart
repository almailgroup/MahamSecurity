import 'dart:math' as math;

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class AppStepperTheme extends InheritedTheme {
  const AppStepperTheme({super.key, required this.data, required super.child});

  final AppStepperThemeData data;

  static AppStepperThemeData of(BuildContext context) {
    return maybeOf(context) ?? const AppStepperThemeData();
  }

  static AppStepperThemeData? maybeOf(BuildContext context) {
    final AppStepperTheme? stepperTheme = context.dependOnInheritedWidgetOfExactType<AppStepperTheme>();
    return stepperTheme?.data ?? Theme.of(context).extension<AppStepperThemeData>();
  }

  @override
  bool updateShouldNotify(AppStepperTheme oldWidget) => data != oldWidget.data;

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    data.debugFillProperties(properties);
  }

  @override
  Widget wrap(BuildContext context, Widget child) {
    return AppStepperTheme(data: data, child: child);
  }
}

class AppStepperThemeData extends ThemeExtension<AppStepperThemeData> with Diagnosticable {
  const AppStepperThemeData({
    this.activeColor,
    this.inactiveColor,
    this.completedColor,
    this.onCompletedColor,
    this.labelStyle,
  });

  final Color? activeColor;
  final Color? inactiveColor;
  final Color? completedColor;
  final Color? onCompletedColor;
  final TextStyle? labelStyle;

  @override
  AppStepperThemeData copyWith({
    Color? activeColor,
    Color? inactiveColor,
    Color? completedColor,
    Color? onCompletedColor,
    TextStyle? labelStyle,
  }) {
    return AppStepperThemeData(
      activeColor: activeColor ?? this.activeColor,
      inactiveColor: inactiveColor ?? this.inactiveColor,
      completedColor: completedColor ?? this.completedColor,
      onCompletedColor: onCompletedColor ?? this.onCompletedColor,
      labelStyle: labelStyle ?? this.labelStyle,
    );
  }

  @override
  ThemeExtension<AppStepperThemeData> lerp(covariant ThemeExtension<AppStepperThemeData>? other, double t) {
    if (other is! AppStepperThemeData) return this;
    return copyWith(
      activeColor: Color.lerp(activeColor, other.activeColor, t),
      inactiveColor: Color.lerp(inactiveColor, other.inactiveColor, t),
      completedColor: Color.lerp(completedColor, other.completedColor, t),
      onCompletedColor: Color.lerp(onCompletedColor, other.onCompletedColor, t),
      labelStyle: TextStyle.lerp(labelStyle, other.labelStyle, t),
    );
  }

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties.add(ColorProperty('activeColor', activeColor, defaultValue: null));
    properties.add(ColorProperty('inactiveColor', inactiveColor, defaultValue: null));
    properties.add(ColorProperty('completedColor', completedColor, defaultValue: null));
    properties.add(ColorProperty('onCompletedColor', onCompletedColor, defaultValue: null));
    labelStyle?.debugFillProperties(properties);
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is AppStepperThemeData &&
          runtimeType == other.runtimeType &&
          activeColor == other.activeColor &&
          inactiveColor == other.inactiveColor &&
          completedColor == other.completedColor &&
          onCompletedColor == other.onCompletedColor &&
          labelStyle == other.labelStyle;

  @override
  int get hashCode =>
      activeColor.hashCode ^
      inactiveColor.hashCode ^
      completedColor.hashCode ^
      onCompletedColor.hashCode ^
      labelStyle.hashCode;
}

class _AppStepperThemeDataDefaults extends AppStepperThemeData {
  _AppStepperThemeDataDefaults(this.context);

  final BuildContext context;
  late final ThemeData _theme = Theme.of(context);
  late final ColorScheme _colors = _theme.colorScheme;
  late final TextTheme _textTheme = _theme.textTheme;

  @override
  Color? get activeColor => _colors.onPrimaryContainer;

  @override
  Color? get inactiveColor => _colors.onSurfaceVariant;

  @override
  Color? get completedColor => _colors.onPrimaryContainer;

  @override
  Color? get onCompletedColor => _colors.onPrimaryContainer;

  @override
  TextStyle? get labelStyle => _textTheme.bodyMedium;
}

class AppStepperPrimaryTheme extends StatelessWidget {
  const AppStepperPrimaryTheme({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    return AppStepperTheme(
      data: AppStepperThemeData(
        activeColor: colorScheme.inversePrimary,
        completedColor: colorScheme.inversePrimary,
        onCompletedColor: colorScheme.primary,
        inactiveColor: colorScheme.inversePrimary.withAlpha(150),
      ),
      child: child,
    );
  }
}

class StepInfo {
  const StepInfo({required this.label, required this.icon});

  final String label;
  final Widget? icon;
}

typedef StepChangedCallback = void Function(int step);

class AppStepper extends StatelessWidget {
  const AppStepper({super.key, required this.steps, required this.currentStep, this.onStepChanged})
    : assert(currentStep > 0 && currentStep <= steps.length);

  final List<StepInfo> steps;
  final int currentStep;
  final StepChangedCallback? onStepChanged;

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      top: false,
      bottom: false,
      minimum: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.small),
      child: Center(
        child: ConstrainedBox(
          constraints: LayoutConstraints.stepper,
          child: Stack(
            alignment: Alignment.topCenter,
            children: [
              LayoutBuilder(
                builder: (context, constraints) {
                  final double maxWidth = constraints.maxWidth;
                  final singleItemWidth = (maxWidth - ((steps.length - 1) * Spacing.small)) / steps.length;
                  final margin = (singleItemWidth / 2) + 24;

                  final AppStepperThemeData stepperTheme = AppStepperTheme.of(context);
                  final AppStepperThemeData defaults = _AppStepperThemeDataDefaults(context);

                  final Color effectiveActiveColor = stepperTheme.activeColor ?? defaults.activeColor!;
                  final Color effectiveInactiveColor = stepperTheme.inactiveColor ?? defaults.inactiveColor!;

                  return Container(
                    height: 40,
                    margin: EdgeInsets.symmetric(horizontal: margin),
                    child: Row(
                      children: List.generate(math.max(0, (steps.length * 2) - 3), (initialIndex) {
                        if (initialIndex.isOdd) return const Gap(48);
                        final index = initialIndex ~/ 2;

                        return Expanded(
                          child: CustomPaint(
                            painter: _DashedLinePainter(
                              color: index + 1 < currentStep ? effectiveActiveColor : effectiveInactiveColor,
                            ),
                          ),
                        );
                      }),
                    ),
                  );
                },
              ),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: List.generate(math.max(0, (steps.length * 2) - 1), (initialIndex) {
                  if (initialIndex.isOdd) return const Gap(Spacing.small);
                  final index = initialIndex ~/ 2;
                  final stepInfo = steps[index];
                  return Expanded(
                    child: StepIndicator(
                      key: Key('StepIndicator_$index'),
                      currentStep: currentStep,
                      step: index + 1,
                      label: stepInfo.label,
                      icon: stepInfo.icon,
                      onPressed: index < currentStep && onStepChanged != null
                          ? () => onStepChanged?.call(index + 1)
                          : null,
                    ),
                  );
                }),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class StepIndicator extends StatelessWidget {
  const StepIndicator({
    super.key,
    required this.currentStep,
    required this.step,
    required this.label,
    required this.icon,
    required this.onPressed,
  });

  final int currentStep;
  final int step;
  final String label;
  final Widget? icon;
  final VoidCallback? onPressed;

  @override
  Widget build(BuildContext context) {
    final AppStepperThemeData stepperTheme = AppStepperTheme.of(context);
    final AppStepperThemeData defaults = _AppStepperThemeDataDefaults(context);

    final bool selected = currentStep == step;
    final bool completed = step < currentStep;

    // final Color effectiveActiveColor = stepperTheme.activeColor ?? defaults.activeColor!;
    final Color effectiveInactiveColor = stepperTheme.inactiveColor ?? defaults.inactiveColor!;
    final Color effectiveCompletedColor = stepperTheme.completedColor ?? defaults.completedColor!;
    final TextStyle? effectiveLabelStyle = stepperTheme.labelStyle ?? defaults.labelStyle;

    final bool isDark = Theme.of(context).brightness == Brightness.dark;
    final bool isActive = completed || selected;

    final Color backgroundColor;
    final Color foregroundColor;
    final Color borderColor;
    final Color labelColor;

    if (isActive) {
      backgroundColor = isDark ? Colors.white : effectiveCompletedColor;
      foregroundColor = isDark ? context.colorScheme.primary : context.colorScheme.secondary;
      borderColor = backgroundColor;
      labelColor = isDark ? Colors.white : effectiveCompletedColor;
    } else {
      backgroundColor = Colors.transparent;
      foregroundColor = effectiveInactiveColor;
      borderColor = effectiveInactiveColor;
      labelColor = effectiveInactiveColor;
    }
    Widget child;
    if (icon != null) {
      child = icon!;
    } else {
      child = Text(step.toString(), textScaler: TextScaler.noScaling);
    }

    return Column(
      children: [
        Material(
          color: backgroundColor,
          shape: CircleBorder(side: BorderSide(color: borderColor)),
          animationDuration: const Duration(milliseconds: 300),
          child: InkWell(
            onTap: onPressed,
            customBorder: const CircleBorder(),
            child: SizedBox.square(
              dimension: 40,
              child: Center(
                child: DefaultTextStyle.merge(
                  style: TextStyle(fontSize: 16, color: foregroundColor, height: 1.0, fontWeight: FontWeight.w700),
                  child: IconTheme(
                    data: IconThemeData(color: foregroundColor, size: 22),
                    child: child,
                  ),
                ),
              ),
            ),
          ),
        ),
        const Gap(Spacing.small),
        DefaultTextStyle.merge(
          style: effectiveLabelStyle?.copyWith(fontSize: 14),
          textAlign: TextAlign.center,
          child: Text(label, style: TextStyle(color: labelColor)),
        ),
      ],
    );
  }
}

class _DashedLinePainter extends CustomPainter {
  const _DashedLinePainter({required this.color});

  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = color
      ..strokeWidth = 1
      ..strokeCap = StrokeCap.round;
    const dashWidth = 4.0;

    // Draw dashed line
    double paintedWidth = 0;
    while (paintedWidth < size.width) {
      final startOffset = Offset(paintedWidth, (size.height - 1) / 2);
      canvas.drawLine(startOffset, startOffset + Offset(math.min(dashWidth, size.width - paintedWidth), 0), paint);
      paintedWidth += dashWidth + 4;
    }
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
