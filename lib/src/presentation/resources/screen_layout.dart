import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';

import 'constraints.dart' show LayoutConstraints;

enum ScreenLayout {
  small(margin: 12, breakpoint: 320),
  normal(margin: 16, breakpoint: 560),
  medium(margin: 20, breakpoint: 960),
  expanded(margin: 24, breakpoint: 960),
  large(margin: 32, breakpoint: 1600),
  extraLarge(margin: 32, breakpoint: 1600);

  final double margin;
  final double breakpoint;

  const ScreenLayout({required this.margin, required this.breakpoint});

  factory ScreenLayout._private(Size size, Orientation orientation) {
    ScreenLayout layout, landscapeLayout;

    switch (size.width) {
      case <= 280:
        layout = ScreenLayout.small;
        landscapeLayout = ScreenLayout.small;
        break;

      case <= 560:
        layout = ScreenLayout.normal;
        landscapeLayout = ScreenLayout.normal;
        break;

      case <= 840:
        layout = ScreenLayout.medium;
        landscapeLayout = ScreenLayout.medium;
        break;

      case <= 1200:
        layout = ScreenLayout.expanded;
        landscapeLayout = ScreenLayout.expanded;
        break;

      case <= 1440:
        layout = ScreenLayout.large;
        landscapeLayout = ScreenLayout.large;
        break;

      default:
        layout = ScreenLayout.extraLarge;
        landscapeLayout = ScreenLayout.extraLarge;
    }

    return switch (orientation) {
      Orientation.portrait => layout,
      Orientation.landscape => landscapeLayout,
    };
  }

  static ScreenLayout of(BuildContext context) {
    return ScreenLayout._private(MediaQuery.sizeOf(context), MediaQuery.orientationOf(context));
  }

  static ScreenLayout fromMediaQuery(MediaQueryData mediaQuery) {
    return ScreenLayout._private(mediaQuery.size, mediaQuery.orientation);
  }

  bool get isLarge => this >= ScreenLayout.large;

  bool get isMedium => this >= ScreenLayout.medium;

  bool get isSmall => this >= ScreenLayout.small;

  bool get isExtraLarge => this >= ScreenLayout.extraLarge;

  bool get isNormal => this >= ScreenLayout.normal;

  bool operator >(ScreenLayout other) => index > other.index;

  bool operator <(ScreenLayout other) => index < other.index;

  bool operator <=(ScreenLayout other) => index <= other.index;

  bool operator >=(ScreenLayout other) => index >= other.index;
}

extension ScreenLayoutExt on BuildContext {
  ScreenLayout get screenLayout => ScreenLayout.of(this);

  bool get showChatInWeb => ScreenLayout.of(this).isLarge;

  bool get showDialog => width > LayoutConstraints.modalDialog.maxWidth;
}

mixin ScreenLayoutMixin<S extends StatefulWidget> on State<S> {
  ScreenLayout? _screenLayout;

  ScreenLayout get screenLayout => _screenLayout ??= ScreenLayout.of(context);

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final currentScreenLayout = ScreenLayout.of(context);
    if (currentScreenLayout != _screenLayout) {
      _screenLayout = currentScreenLayout;
      onScreenLayoutChanged();
    }
  }

  void onScreenLayoutChanged() {}
}
