import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/presentation/ui/tasks/logic/tasks_event.dart';
import 'package:security_saas/src/presentation/ui/tasks/logic/tasks_state.dart';

class TasksBloc extends Bloc<TasksEvent, TasksState> {
  TasksBloc() : super(TasksState());
}
