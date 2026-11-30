import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/leave_setting/logic/leave_setting_bloc.dart';
import 'package:security_saas/src/presentation/ui/settings/option/leave_setting/logic/leave_setting_event.dart';
import 'package:security_saas/src/presentation/ui/settings/option/leave_setting/logic/leave_setting_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/leave_setting/widget/widget.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class LeaveSettingView extends StatelessWidget {
  const LeaveSettingView({super.key});

  void _onStatusChanged(BuildContext context, LeaveSettingState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      showSuccessMessage(context: context, content: AppLocalizations.of(context).leaveSettingDescription);
      if (context.mounted) context.pop();
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (_) => LeaveSettingBloc(
        settingRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: BlocListener<LeaveSettingBloc, LeaveSettingState>(
        listenWhen: (previous, current) => previous.status != current.status,
        listener: _onStatusChanged,
        child: const _LeaveSettingView(),
      ),
    );
  }
}

class _LeaveSettingView extends StatefulWidget {
  const _LeaveSettingView();

  @override
  State<_LeaveSettingView> createState() => _LeaveSettingViewState();
}

class _LeaveSettingViewState extends State<_LeaveSettingView> {
  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final colorScheme = context.colorScheme;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    final isSupervisor = {UserType.companyRole}.contains(userType);
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.leaveSettingUpdate.key);

    if (!canView) {
      return Scaffold(
        appBar: CustomAppBar(title: l10n.leaveSetting),
        body: const AccessDeniedView(),
      );
    }

    return Scaffold(
      bottomNavigationBar:
          {UserType.companyRole}.contains(userType) &&
              !(rolePermissionList.contains(RolePermissionEnum.leaveSettingUpdate.key))
          ? const SizedBox.shrink()
          : BlocSelector<LeaveSettingBloc, LeaveSettingState, bool>(
              selector: (state) => state.isValid,
              builder: (context, isValid) {
                return BottomButtonView(
                  child: ElevatedButton(
                    style: ElevatedButtonPrimaryStyle(context),
                    onPressed: isValid ? () => context.read<LeaveSettingBloc>().add(SaveLeaveSetting()) : null,
                    child: Text(l10n.save, style: TextStyle(color: colorScheme.onPrimary)),
                  ),
                );
              },
            ),
      appBar: CustomAppBar(title: l10n.leaveSetting),
      body: SingleChildScrollView(
        padding: PaddingValue.large,
        child: BlocBuilder<LeaveSettingBloc, LeaveSettingState>(
          builder: (context, state) => IgnorePointer(
            ignoring:
                {UserType.companyRole}.contains(userType) &&
                !(rolePermissionList.contains(RolePermissionEnum.leaveSettingUpdate.key)),
            child: LeaveSettingForm(data: state.data),
          ),
        ),
      ),
    );
  }
}
