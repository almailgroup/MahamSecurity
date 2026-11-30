import 'package:flutter/material.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

abstract interface class LayoutConstants {
  static const Size maximumButtonSize = Size.fromWidth(600);
  static const Size minimumButtonSize = Size(120, 36);
}

abstract interface class LayoutConstraints {
  static const BoxConstraints modalDialog = BoxConstraints(maxWidth: 480, maxHeight: 640, minWidth: 280);
  static const BoxConstraints compat = BoxConstraints(maxWidth: AdaptiveLayoutBreakpoints.compat);
  static const BoxConstraints medium = BoxConstraints(maxWidth: AdaptiveLayoutBreakpoints.medium);

  static const BoxConstraints formField = BoxConstraints(maxWidth: AdaptiveLayoutBreakpoints.compat);
  static const BoxConstraints forms = BoxConstraints(maxWidth: AdaptiveLayoutBreakpoints.compat);
  static const BoxConstraints emptyView = BoxConstraints(maxWidth: AdaptiveLayoutBreakpoints.compat);
  static const BoxConstraints stepper = BoxConstraints(maxWidth: 1200);
}
