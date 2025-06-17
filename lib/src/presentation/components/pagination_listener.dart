import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

typedef PaginationRefreshCallback = Future<void> Function(BuildContext context);
typedef PaginationScrollToEnd = void Function(BuildContext context);

class PaginationListener extends StatelessWidget {
  const PaginationListener({
    super.key,
    this.onRefresh,
    required this.onScrollToEnd,
    required this.child,
  });

  final PaginationRefreshCallback? onRefresh;
  final PaginationScrollToEnd onScrollToEnd;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    Widget child = this.child;
    child = NotificationListener<UserScrollNotification>(
      onNotification: (notification) {
        if (notification.metrics.pixels >= notification.metrics.maxScrollExtent) {
          onScrollToEnd(context);
        }
        return false;
      },
      child: child,
    );
    if (onRefresh != null) {
      return RefreshIndicator.adaptive(
        onRefresh: () => onRefresh!.call(context),
        child: child,
      );
    }
    return child;
  }

  @override
  void debugFillProperties(DiagnosticPropertiesBuilder properties) {
    super.debugFillProperties(properties);
    properties.add(DiagnosticsProperty<Widget>('child', child));
    properties.add(ObjectFlagProperty<PaginationRefreshCallback>.has('onRefresh', onRefresh));
    properties.add(ObjectFlagProperty<PaginationScrollToEnd>.has('onScrollToEnd', onScrollToEnd));
  }
}
