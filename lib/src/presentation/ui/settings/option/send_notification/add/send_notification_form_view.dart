import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/send_notification_repository.dart';
import 'package:security_saas/src/data/repository/site_supervisor_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_notification/add/logic/send_notification_form_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_notification/add/logic/send_notification_form_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_notification/add/widgets/widgets.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class AddSendNotificationView extends StatelessWidget {
  const AddSendNotificationView({super.key});

  void _onStatusChanged(BuildContext context, SendNotificationFormState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      showSuccessMessage(context: context, content: context.localizations.notificationSentSuccessfully);
      context.pop(true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => SendNotificationFormCubit(
        sendNotificationRepository: RepositoryProvider.of<SendNotificationRepository>(context),
        guardRepository: RepositoryProvider.of<GuardRepository>(context),
        siteSupervisorRepository: RepositoryProvider.of<SiteSupervisorRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: BlocListener<SendNotificationFormCubit, SendNotificationFormState>(
        listenWhen: (prev, curr) => prev.status != curr.status,
        listener: _onStatusChanged,
        child: const _AddSendNotificationView(),
      ),
    );
  }
}

class _AddSendNotificationView extends StatelessWidget {
  const _AddSendNotificationView();

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return Scaffold(
      appBar: CustomAppBar(title: l10n.sendNotification),
      bottomNavigationBar: BottomButtonView(
        child: BlocSelector<SendNotificationFormCubit, SendNotificationFormState, bool>(
          selector: (state) => state.isValid,
          builder: (context, isValid) {
            return BlocSelector<SendNotificationFormCubit, SendNotificationFormState, bool>(
              selector: (state) => state.status is ProgressStatusProcessing,
              builder: (context, isBusy) {
                return ElevatedButton(
                  style: ElevatedButtonPrimaryStyle(context),
                  onPressed: !isValid || isBusy
                      ? null
                      : () {
                          context.hideKeyboard();
                          context.read<SendNotificationFormCubit>().submit();
                        },
                  child: Text(l10n.send, style: TextStyle(color: context.colorScheme.onPrimary)),
                );
              },
            );
          },
        ),
      ),
      body: CustomScrollView(
        slivers: [
          SliverSafeArea(
            minimum: const EdgeInsets.all(Spacing.large),
            sliver: SliverToBoxAdapter(
              child: Center(
                child: ConstrainedBox(
                  constraints: LayoutConstraints.forms,
                  child: const Form(child: SendNotificationForm()),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
