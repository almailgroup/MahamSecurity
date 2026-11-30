import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/send_email_repository.dart';
import 'package:security_saas/src/data/repository/site_supervisor_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_email/add/logic/send_email_form_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_email/add/logic/send_email_form_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/send_email/add/widgets/widgets.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class AddSendEmailView extends StatelessWidget {
  const AddSendEmailView({super.key});

  void _onStatusChanged(BuildContext context, SendEmailFormState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      showSuccessMessage(context: context, content: context.localizations.emailSentSuccessfully);
      context.pop(true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => SendEmailFormCubit(
        sendEmailRepository: RepositoryProvider.of<SendEmailRepository>(context),
        amazonRepository: RepositoryProvider.of<AmazonRepository>(context),
        guardRepository: RepositoryProvider.of<GuardRepository>(context),
        siteSupervisorRepository: RepositoryProvider.of<SiteSupervisorRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: BlocListener<SendEmailFormCubit, SendEmailFormState>(
        listenWhen: (prev, curr) => prev.status != curr.status,
        listener: _onStatusChanged,
        child: const _AddSendEmailView(),
      ),
    );
  }
}

class _AddSendEmailView extends StatelessWidget {
  const _AddSendEmailView();

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return Scaffold(
      appBar: CustomAppBar(title: l10n.sendEmail),
      bottomNavigationBar: BottomButtonView(
        child: BlocSelector<SendEmailFormCubit, SendEmailFormState, bool>(
          selector: (state) => state.isValid,
          builder: (context, isValid) {
            return BlocSelector<SendEmailFormCubit, SendEmailFormState, bool>(
              selector: (state) => state.status is ProgressStatusProcessing,
              builder: (context, isBusy) {
                return ElevatedButton(
                  style: ElevatedButtonPrimaryStyle(context),
                  onPressed: !isValid || isBusy
                      ? null
                      : () {
                          context.hideKeyboard();
                          context.read<SendEmailFormCubit>().submit();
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
                child: ConstrainedBox(constraints: LayoutConstraints.forms, child: const Form(child: SendEmailForm())),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
