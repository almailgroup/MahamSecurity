import 'dart:async';
import 'dart:math' as math;

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

void showSuccessMessage({required BuildContext context, required String content}) {
  final alertMessage = AlertMessage(
    content: content,
    leading: const Icon(Icons.check_circle_outline_rounded),
    style: AlertMessageStyle.success,
    position: AlertMessagePosition.top,
  );
  showAlertMessage(context, alertMessage);
}

void showSuccessMessageWithAction({
  required BuildContext context,
  required String content,
  required String actionText,
  required VoidCallback onAction,
}) {
  final alertMessage = AlertMessage(
    content: content,
    leading: const Icon(Icons.check_circle_outline_rounded),
    style: AlertMessageStyle.success,
    position: AlertMessagePosition.bottom,
    actionText: actionText,
    onAction: onAction,
  );
  showAlertMessage(context, alertMessage);
}

void showErrorMessage({required BuildContext context, required String content}) {
  final alertMessage = AlertMessage(
    content: content,
    leading: const Icon(Icons.error_outline_rounded),
    style: AlertMessageStyle.error,
    position: AlertMessagePosition.top,
  );
  showAlertMessage(context, alertMessage);
}

OverlayEntry? _activeAlertOverlayEntry;

void dismissAlertMessages() {
  _activeAlertOverlayEntry?.remove();
  _activeAlertOverlayEntry = null;
}

void showAlertMessage(BuildContext context, AlertMessage alertMessage) {
  dismissAlertMessages();
  OverlayState? overlayState = Navigator.of(context, rootNavigator: true).overlay;
  if (overlayState == null) return;

  OverlayEntry? overlayEntry;
  final isBottom = alertMessage.position == AlertMessagePosition.bottom;

  final Widget overlay = Directionality(
    textDirection: Directionality.of(context),
    child: Builder(
      builder: (context) {
        final mediaQuery = MediaQuery.of(context);
        return Positioned.fill(
          top: math.max(mediaQuery.padding.top + Spacing.normal, Spacing.normal),
          left: math.max(mediaQuery.padding.left, Spacing.normal),
          right: math.max(mediaQuery.padding.right, Spacing.normal),
          bottom: math.max(mediaQuery.padding.bottom, mediaQuery.viewInsets.bottom) + Spacing.normal,
          child: Align(
            alignment: isBottom ? AlignmentDirectional.bottomCenter : AlignmentDirectional.topCenter,
            heightFactor: 1.0,
            child: _AlertMessageView(
              content: alertMessage.content,
              leading: alertMessage.leading,
              style: alertMessage.style,
              position: alertMessage.position,
              actionText: alertMessage.actionText,
              onAction: alertMessage.onAction,
              duration: const Duration(seconds: 5),
              onRemoved: () {
                if (_activeAlertOverlayEntry == overlayEntry) {
                  _activeAlertOverlayEntry = null;
                }
                overlayEntry?.remove();
              },
            ),
          ),
        );
      },
    ),
  );

  overlayEntry = OverlayEntry(builder: (context) => overlay);
  _activeAlertOverlayEntry = overlayEntry;
  overlayState.insert(overlayEntry);
}

enum AlertMessageStyle { general, success, error }

enum AlertMessagePosition { top, bottom }

class AlertMessage {
  const AlertMessage({
    required this.content,
    this.leading,
    this.style = AlertMessageStyle.general,
    this.position = AlertMessagePosition.top,
    this.actionText,
    this.onAction,
  });

  final String content;
  final Widget? leading;
  final AlertMessageStyle style;
  final AlertMessagePosition position;
  final String? actionText;
  final VoidCallback? onAction;

  @override
  bool operator ==(Object other) =>
      identical(this, other) ||
      other is AlertMessage &&
          runtimeType == other.runtimeType &&
          content == other.content &&
          leading == other.leading &&
          style == other.style &&
          position == other.position &&
          actionText == other.actionText &&
          onAction == other.onAction;

  @override
  int get hashCode =>
      content.hashCode ^
      leading.hashCode ^
      style.hashCode ^
      position.hashCode ^
      actionText.hashCode ^
      onAction.hashCode;
}

class _AlertMessageView extends StatefulWidget {
  const _AlertMessageView({
    required this.content,
    required this.leading,
    this.style = AlertMessageStyle.general,
    this.position = AlertMessagePosition.top,
    this.actionText,
    this.onAction,
    required this.duration,
    required this.onRemoved,
  });

  final String content;
  final Widget? leading;
  final AlertMessageStyle style;
  final AlertMessagePosition position;
  final String? actionText;
  final VoidCallback? onAction;
  final Duration duration;
  final VoidCallback onRemoved;

  @override
  State<_AlertMessageView> createState() => _AlertMessageViewState();

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties.add(StringProperty('content', content));
    properties.add(DiagnosticsProperty<Widget?>('leading', leading));
    properties.add(EnumProperty<AlertMessageStyle>('style', style));
    properties.add(EnumProperty<AlertMessagePosition>('position', position));
    properties.add(DiagnosticsProperty<Duration>('duration', duration));
    properties.add(ObjectFlagProperty<VoidCallback>.has('onRemoved', onRemoved));
  }
}

class _AlertMessageViewState extends State<_AlertMessageView> with SingleTickerProviderStateMixin {
  late final AnimationController _controller;
  late final Animation<Offset> _slideAnimation;
  final GlobalKey _dismissibleKey = GlobalKey();
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      duration: const Duration(milliseconds: 300),
      reverseDuration: const Duration(milliseconds: 300),
      vsync: this,
    );
    final isBottom = widget.position == AlertMessagePosition.bottom;
    _slideAnimation = _controller.drive(
      Tween(
        begin: isBottom ? const Offset(0, 0.5) : const Offset(0, -0.5),
        end: Offset.zero,
      ).chain(CurveTween(curve: Curves.fastOutSlowIn)),
    );

    _timer = Timer(widget.duration, _dismiss);
    _controller.forward();
  }

  @override
  void dispose() {
    _controller.dispose();
    _timer?.cancel();
    super.dispose();
  }

  void _dismiss() {
    _controller.reverse().whenComplete(_onDismissed);
  }

  void _onDismissed() {
    _controller.reverse();
    widget.onRemoved();
  }

  @override
  Widget build(BuildContext context) {
    final theme = context.theme;
    final colorScheme = theme.colorScheme;
    final statusColor = theme.extension<StatusColor>();

    Color effectiveForegroundColor = switch (widget.style) {
      AlertMessageStyle.general => colorScheme.primary,
      AlertMessageStyle.success => statusColor?.success ?? colorScheme.primary,
      AlertMessageStyle.error => colorScheme.error,
    };

    final contentTextStyle = DefaultTextStyle.of(
      context,
    ).style.merge(theme.textTheme.bodyMedium).copyWith(color: effectiveForegroundColor);

    Widget child = Row(
      spacing: Spacing.medium,
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        if (widget.leading != null)
          IconTheme(
            data: IconThemeData(color: effectiveForegroundColor),
            child: widget.leading!,
          ),
        Expanded(
          child: Text(widget.content, textAlign: TextAlign.start, maxLines: 6, overflow: TextOverflow.ellipsis),
        ),
        if (widget.actionText != null && widget.onAction != null)
          TextButton(
            onPressed: () {
              widget.onAction!();
              _dismiss();
            },
            style: TextButton.styleFrom(
              foregroundColor: effectiveForegroundColor,
              padding: const EdgeInsets.symmetric(horizontal: Spacing.small),
            ),
            child: Text(
              widget.actionText!,
              style: const TextStyle(fontWeight: FontWeight.bold),
            ),
          ),
      ],
    );

    child = Material(
      clipBehavior: Clip.antiAlias,
      color: colorScheme.surfaceContainerLow,
      shape: Shapes.medium.copyWith(side: BorderSide(color: colorScheme.outlineVariant)),
      textStyle: contentTextStyle,
      child: Container(
        constraints: const BoxConstraints(minHeight: 48, maxWidth: 600),
        padding: const EdgeInsets.symmetric(horizontal: Spacing.medium, vertical: Spacing.medium),
        child: child,
      ),
    );

    return SlideTransition(
      position: _slideAnimation,
      child: Semantics(
        container: true,
        liveRegion: true,
        onDismiss: _onDismissed,
        child: Dismissible(
          key: _dismissibleKey,
          direction: DismissDirection.horizontal,
          onDismissed: (direction) => _onDismissed(),
          child: child,
        ),
      ),
    );
  }
}
