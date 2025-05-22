import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';

import 'logic/shifting_bloc.dart';

class ShiftingView extends StatelessWidget {
  const ShiftingView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(create: (context) => ShiftingBloc(), child: const _ShiftingView());
  }
}

class _ShiftingView extends StatefulWidget {
  const _ShiftingView();

  @override
  State<_ShiftingView> createState() => _ShiftingViewState();
}

class _ShiftingViewState extends State<_ShiftingView> {
  @override
  Widget build(BuildContext context) {
    return const Scaffold();
  }
}
