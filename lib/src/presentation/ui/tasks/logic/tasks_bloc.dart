import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/ui/tasks/logic/tasks_event.dart';
import 'package:security_saas/src/presentation/ui/tasks/logic/tasks_state.dart';

class TasksBloc extends Bloc<TasksEvent, TasksState> {
  TasksBloc() : super(const TasksState()) {
    on<SetTaskList>(taskList);
    on<TabIndex>(changeTabIndex);
    on<StatusValue>(changeStatus);
  }

  void taskList(SetTaskList event, Emitter<TasksState> emit) {
    final list = [
      TaskModel(
        title: 'Security',
        subTitle: 'Ensure only authorized personnel are allowed through the gate. No exceptions.',
        securityType: 1,
        status: TasksStatus.pending.value ?? '',
      ),
      TaskModel(
        title: 'Patroling',
        subTitle: 'Give entry card to ramesh and other equipment',
        securityType: 2,
        status: TasksStatus.inProgress.value ?? '',
      ),
      TaskModel(title: 'Security', subTitle: 'Check everywhere', securityType: 1, status: TasksStatus.done.value ?? ''),
      TaskModel(
        title: 'Security',
        subTitle: 'Stay alert and ensure no one enters without permission.',
        securityType: 1,
        status: TasksStatus.pending.value ?? '',
      ),
      TaskModel(
        title: 'Patroling',
        subTitle: 'Give locker key to mahesh shah',
        securityType: 2,
        status: TasksStatus.inProgress.value ?? '',
      ),
      TaskModel(
        title: 'Security',
        subTitle: 'Stop all unverified entries. Maintain strict access control.',
        securityType: 1,
        status: TasksStatus.done.value ?? '',
      ),
    ];
    emit(state.copyWith(taskList: list));
  }

  void changeTabIndex(TabIndex event, Emitter<TasksState> emit) {
    emit(state.copyWith(tabIndex: event.index));
  }

  void changeStatus(StatusValue event, Emitter<TasksState> emit) {
    emit(state.copyWith(statusValue: event.value));
  }
}
