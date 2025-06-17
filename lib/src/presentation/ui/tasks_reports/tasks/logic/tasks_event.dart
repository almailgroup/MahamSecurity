import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/utils/enum.dart';

sealed class TasksEvent {}

final class ChangeStatusValue extends PaginationListEvent {
  final TasksStatus value;
  final String taskId;

  const ChangeStatusValue({required this.value, required this.taskId});
}
