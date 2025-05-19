sealed class TasksEvent {}

final class SetTaskList extends TasksEvent {
  SetTaskList();
}

final class TabIndex extends TasksEvent {
  final int index;

  TabIndex({required this.index});
}

final class StatusValue extends TasksEvent {
  final String value;

  StatusValue({required this.value});
}
