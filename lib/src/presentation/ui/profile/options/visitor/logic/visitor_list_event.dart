import 'package:flutter/foundation.dart';
import 'package:security_saas/src/core/core.dart';

@immutable
sealed class VisitorListEvent {
  const VisitorListEvent();
}

class FetchVisitorList extends VisitorListEvent {
  const FetchVisitorList();
}

class LoadMoreVisitorList extends VisitorListEvent {
  const LoadMoreVisitorList();
}

class RefreshVisitorList extends VisitorListEvent {
  const RefreshVisitorList();
}

class MarkVisitorAsRead extends VisitorListEvent {
  final String notificationId;

  const MarkVisitorAsRead(this.notificationId);
}

class DeleteVisitor extends PaginationListEvent {
  const DeleteVisitor(this.id,this.callback);

  final String id;
  final VoidCallback callback;

}
