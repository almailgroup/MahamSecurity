import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/presentation/components/bottom_bar.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/utils/enum.dart';

class MainView extends StatefulWidget {
  const MainView({super.key});

  @override
  State<MainView> createState() => _MainViewState();
}

class _MainViewState extends State<MainView> {
  @override
  void initState() {
    super.initState();
    // `context` isn't usable here until after `build`
    // So we defer it slightly using `addPostFrameCallback`
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<MainNavigationBloc>().add(const GetCurrentLocation());
    });
  }

  void _onLogoutStatusChanged(BuildContext context, MainNavigationState state) {
    if (state.logoutStatus case ProgressStatusSuccess<bool>()) {
      context.go('/login');
      context.read<MainNavigationBloc>().add(const MainSocketDisConnect());
      context.read<UserProfileBloc>().add(const UserLoggedOut());
    }
  }

  void _onPermissionStatusChanged(BuildContext context, MainNavigationState state) {
    if (state.permissionStatus case ProgressStatusSuccess<bool>()) {
      context.read<UserProfileBloc>().add(const GetRolePermission());
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocListener<MainNavigationBloc, MainNavigationState>(
      listener: _onPermissionStatusChanged,
      listenWhen: (previous, current) => (previous.permissionStatus != current.permissionStatus),
      child: BlocListener<MainNavigationBloc, MainNavigationState>(
        listener: _onLogoutStatusChanged,
        listenWhen: (previous, current) => (previous.logoutStatus != current.logoutStatus),
        child: PopScope(
          canPop: false,
          onPopInvokedWithResult: (didPop, result) {
            final currentState = context.read<MainNavigationBloc>().state;
            if (currentState.destination != MainNavDestination.home) {
              context.read<MainNavigationBloc>().add(const MainNavigationBackPressed());
            } else {
              SystemNavigator.pop();
            }
          },
          child: Scaffold(
            extendBody: true,
            resizeToAvoidBottomInset: false,
            body: Stack(
              children: [
                BlocSelector<MainNavigationBloc, MainNavigationState, ({MainNavDestination currentDrawerOption})>(
                  selector: (state) => (currentDrawerOption: state.destination),
                  builder: (context, state) {
                    final currentDrawerOption = state.currentDrawerOption;
                    Widget child = switch (currentDrawerOption) {
                      MainNavDestination.home => const HomeView(),
                      MainNavDestination.tasks => const TasksView(args: TasksLogsArgument(isShowLeading: false)),
                      MainNavDestination.shift => const ShiftScreen(args: ShiftArgument(isShowLeading: false)),
                      MainNavDestination.instruction => const InstructionView(showLeading: false),
                      MainNavDestination.setting => const SettingsScreen(),
                      MainNavDestination.shifting => const ShiftingListView(fromHomeView: true),
                    };
                    return child;
                  },
                ),
              ],
            ),
            bottomNavigationBar: const AppBottomBar(),
          ),
        ),
      ),
    );
  }
}
