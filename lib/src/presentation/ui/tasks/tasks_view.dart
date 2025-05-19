import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/tab_bar.dart';
import 'package:security_saas/src/presentation/ui/tasks/logic/tasks_bloc.dart';
import 'package:security_saas/src/presentation/ui/tasks/widgets/widgets.dart';
import 'package:security_saas/src/utils/log.dart';
import 'logic/tasks_event.dart';
import 'logic/tasks_state.dart';

enum TasksStatus {
  inProgress('In-progress', Color(0xFF32ADE6)),
  pending('Pending', Color(0xFFFFC107)),
  done('Done', Color(0xFF00AA73));

  final String? value;
  final Color? color;

  const TasksStatus(this.value, this.color);
}

class TaskModel {
  final String title;
  final String subTitle;
  final int securityType;
  final String status;

  const TaskModel({required this.title, required this.subTitle, required this.securityType, required this.status});
}

class TasksView extends StatelessWidget {
  const TasksView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(create: (context) => TasksBloc()..add(SetTaskList()), child: const _TasksView());
  }
}

class _TasksView extends StatefulWidget {
  const _TasksView();

  @override
  State<_TasksView> createState() => _TasksViewState();
}

class _TasksViewState extends State<_TasksView> with TickerProviderStateMixin {
  late final TabController _tabController;

  @override
  void initState() {
    super.initState();
    _tabController = TabController(length: 2, vsync: this, initialIndex: context.read<TasksBloc>().state.tabIndex);
    Log.debug('tabIndex====>${context.read<TasksBloc>().state.tabIndex}');
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;

    return Scaffold(
      appBar: CustomAppBar(title: localizations.tasks, showLeading: false),
      body: BlocSelector<TasksBloc, TasksState, ({List<TaskModel> taskModel, int index, String value})>(
        selector: (state) => (taskModel: state.taskList ?? [], index: state.tabIndex, value: state.statusValue),
        builder: (context, state) {
          Log.debug('tabIndex====>${context.read<TasksBloc>().state.tabIndex}');
          Log.debug('statusValue====>${context.read<TasksBloc>().state.statusValue}');
          return Column(
            children: [
              FillTabBar(
                tabs: [const Tab(text: 'Tasks'), const Tab(text: 'Reports')],
                controller: _tabController,
                onTap: (value) {
                  context.read<TasksBloc>().add(TabIndex(index: value));
                  _tabController.animateTo(value);
                },
              ),
              Expanded(
                child: TabBarView(
                  controller: _tabController,
                  physics: const NeverScrollableScrollPhysics(),
                  children: List.generate(
                    2,
                    (_) => TaskReportsTabView(
                      list: state.taskModel,
                      tabIndex: state.index,
                      onChanged: (p0) => context.read<TasksBloc>().add(StatusValue(value: p0 ?? '')),
                      statusValue: state.value,
                    ),
                  ),
                ),
              ),
              Gap(context.bottomPadding),
            ],
          );
        },
      ),
    );
  }
}
