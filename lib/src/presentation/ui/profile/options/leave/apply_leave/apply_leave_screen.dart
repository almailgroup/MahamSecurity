import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/alert_message.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/bottom_button_view.dart';
import 'package:security_saas/src/presentation/logic/user_profile.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/apply_leave/logic/apply_leave_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/apply_leave/logic/apply_leave_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/apply_leave/widgets/apply_leave_form.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class ApplyLeaveScreen extends StatelessWidget {
  const ApplyLeaveScreen({super.key});

  void _onStatusChanged(BuildContext context, LeaveState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      showSuccessMessage(context: context, content: context.localizations.leaveAppliedSuccessfully);
      context.pop(true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (context) => LeaveCubit(
            userRepository: RepositoryProvider.of(context),
            leaveRepository: RepositoryProvider.of(context),
            guardRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
          ),
      child: BlocListener<LeaveCubit, LeaveState>(
        listenWhen: (prev, curr) => prev.status != curr.status,
        listener: _onStatusChanged,
        child: const _LeaveView(),
      ),
    );
  }
}

class _LeaveView extends StatelessWidget {
  const _LeaveView();

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    Future<void> onApplyLeave() async {
      FocusScope.of(context).unfocus();

      if (userType == UserType.company ||  {UserType.supervisor}.contains(userType)) {
        await context.read<LeaveCubit>().applyCompanyLeave();
      } else {
        await context.read<LeaveCubit>().submitEntry();
      }
    }

    return Scaffold(
      resizeToAvoidBottomInset: true,
      bottomNavigationBar: BlocSelector<LeaveCubit, LeaveState, bool>(
        selector: (state) => state.isValid,
        builder: (context, isValid) {
          return BottomButtonView(
            child: ElevatedButton(
              style: ElevatedButtonPrimaryStyle(context),
              onPressed: isValid ? onApplyLeave : null,
              child: Text(localizations.apply, style: TextStyle(color: context.colorScheme.onPrimary)),
            ),
          );
        },
      ),
      appBar: CustomAppBar(title: localizations.applyLeave),
      body: SingleChildScrollView(
        child: Padding(
          padding: PaddingValue.normal,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Center(
                child: ConstrainedBox(
                  constraints: LayoutConstraints.forms,
                  child: Form(child: LeaveForm(userType: userType)),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
