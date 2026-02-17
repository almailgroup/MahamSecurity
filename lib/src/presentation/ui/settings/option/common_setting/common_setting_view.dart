import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/alert_message.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/bottom_button_view.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/common_setting/logic/common_setting_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/common_setting/widgets/widgets.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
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
    return Scaffold(
      bottomNavigationBar: BottomButtonView(
        child: BlocBuilder<CommonSettingBloc, CommonSettingState>(
          builder: (context, state) {
            return ElevatedButton(
              style: ElevatedButtonPrimaryStyle(context),
              onPressed: !state.isValid
                  ? null
                  : () async {
                      context.read<CommonSettingBloc>().add(AttendanceSettingEvent());
                    },
              child: Text(l10n.save, style: TextStyle(color: context.colorScheme.onPrimary)),
            );
          },
        ),
      ),
      appBar: CustomAppBar(title: l10n.commonSetting),
      body: BlocBuilder<CommonSettingBloc, CommonSettingState>(
        builder: (context, state) {
          return const Padding(
            padding: PaddingValue.large,
            child: Column(children: [AttendanceForm()]),
          );
        },
      ),
    );
  }
}
