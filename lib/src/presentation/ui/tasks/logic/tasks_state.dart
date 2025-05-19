import 'package:equatable/equatable.dart';
import 'package:security_saas/src/presentation/presentation.dart';

final class TasksState extends Equatable {
  final List<TaskModel>? taskList;
  final int tabIndex;
  final String statusValue;

  @override
  List<Object?> get props => [taskList, tabIndex, statusValue];

  const TasksState({this.taskList, this.tabIndex = 0, this.statusValue = ''});

  TasksState copyWith({List<TaskModel>? taskList, int? tabIndex, String? statusValue}) {
    return TasksState(
      taskList: taskList ?? this.taskList,
      tabIndex: tabIndex ?? this.tabIndex,
      statusValue: statusValue ?? this.statusValue,
    );
  }
}
