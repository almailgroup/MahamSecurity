import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';

import 'logic/assign_guard_cubit.dart';

class AssignGuardView extends StatelessWidget {
  const AssignGuardView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(create: (context) => AssignGuardCubit(), child: const _AssignGuardView());
  }
}

class _AssignGuardView extends StatefulWidget {
  const _AssignGuardView();

  @override
  State<_AssignGuardView> createState() => _AssignGuardViewState();
}

class _AssignGuardViewState extends State<_AssignGuardView> {
  @override
  Widget build(BuildContext context) {
    return const Scaffold(appBar: CustomAppBar(title: 'Assign Guard'));
  }
}
