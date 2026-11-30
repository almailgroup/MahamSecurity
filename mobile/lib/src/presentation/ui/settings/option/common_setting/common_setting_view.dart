import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/common_setting/logic/common_setting_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/common_setting/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import '../../../../logic/user_profile.dart';
import 'logic/common_setting_bloc.dart';
import 'logic/common_setting_event.dart';

class CommonSettingView extends StatelessWidget {
  final UpdateAttendanceSettingArgs? args;

  void _onStatusChanged(BuildContext context, CommonSettingState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      showSuccessMessage(context: context, content: AppLocalizations.of(context).settingUpdatedSuccessfully);
      context.pop();
    }
  }

  const CommonSettingView({super.key, this.args});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (_) => CommonSettingBloc(
        loadingHandler: LoadingDialogHandler(context: context),
        settingRepository: RepositoryProvider.of(context),
      )..add(GetAttendanceSettingEvent()),
      child: BlocListener<CommonSettingBloc, CommonSettingState>(
        listenWhen: (prev, curr) => prev.status != curr.status,
        listener: _onStatusChanged,
        child: const _CommonSettingView(),
      ),
    );
  }
}

class _CommonSettingView extends StatefulWidget {
  const _CommonSettingView();

  @override
  State<_CommonSettingView> createState() => _CommonSettingViewState();
}

class _CommonSettingViewState extends State<_CommonSettingView> {
  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final isSupervisor = {UserType.companyRole}.contains(userType);
    final canUpdateSetting =
        !isSupervisor ||
        (rolePermissionList.contains(RolePermissionEnum.commonSettingUpdate.key) &&
            rolePermissionList.contains(RolePermissionEnum.commonSettingView.key));
    final canView = !isSupervisor || (rolePermissionList.contains(RolePermissionEnum.commonSettingView.key));
    return Scaffold(
      bottomNavigationBar: canUpdateSetting
          ? BottomButtonView(
              child: BlocBuilder<CommonSettingBloc, CommonSettingState>(
                builder: (context, state) {
                  return ElevatedButton(
                    style: ElevatedButtonPrimaryStyle(context),
                    onPressed: !state.isValid
                        ? null
                        : () async {
                            final bloc = context.read<CommonSettingBloc>();
                            final current = bloc.state;
                            final originalReturn = current.data?.guardAssetReturnEnabled ?? false;
                            int? applyTo;
                            if (originalReturn != current.guardAssetReturnEnabled) {
                              applyTo = await _confirmAssetReturnApplyTo(context);
                              if (!context.mounted) return;
                              if (applyTo == null) return;
                            }
                            bloc.add(AttendanceSettingEvent(applyTo: applyTo ?? 0));
                          },
                    child: Text(l10n.save, style: TextStyle(color: context.colorScheme.onPrimary)),
                  );
                },
              ),
            )
          : null,
      appBar: CustomAppBar(title: l10n.commonSetting),
      body: canView
          ? BlocBuilder<CommonSettingBloc, CommonSettingState>(
              builder: (context, state) {
                return SingleChildScrollView(
                  padding: PaddingValue.large,
                  child: Column(children: [AttendanceForm(readOnly: !canUpdateSetting)]),
                );
              },
            )
          : const AccessDeniedView(),
    );
  }
}

Future<int?> _confirmAssetReturnApplyTo(BuildContext context) {
  final l10n = context.localizations;
  return showDialog<int>(
    context: context,
    builder: (dialogContext) {
      return CommonAlertDialog(
        title: l10n.applyEmployeeAssetReturnTitle,
        content:
            '${l10n.applyEmployeeAssetReturnDesc}\n\n${l10n.allEmployees} — ${l10n.allEmployeesAssetReturnDesc}\n\n${l10n.newEmployeesOnly} — ${l10n.newEmployeesAssetReturnDesc}',
        hasCloseButton: true,
        onClose: () => Navigator.of(dialogContext).pop(),
        negativeButton: ModalButton(
          label: l10n.newEmployeesOnly,
          onPressed: () => Navigator.of(dialogContext).pop(0),
        ),
        positiveButton: ModalButton(
          label: l10n.allEmployees,
          onPressed: () => Navigator.of(dialogContext).pop(1),
        ),
      );
    },
  );
}
