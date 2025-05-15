import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/ui/tasks/logic/tasks_bloc.dart';

class TasksView extends StatelessWidget {
  const TasksView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(create: (context) => TasksBloc(), child: const _TasksView());
  }
}

class _TasksView extends StatefulWidget {
  const _TasksView();

  @override
  State<_TasksView> createState() => _TasksViewState();
}

class _TasksViewState extends State<_TasksView> {
  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;

    return Scaffold(appBar: CustomAppBar(title: localizations.tasks, showLeading: false));
  }
}
