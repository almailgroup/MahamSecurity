import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/exceptions.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/services/network/response/schedule_task_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/alert_message.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/bottom_button_view.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/notes_documents/logic/attach_notes_document_cubit.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/notes_documents/logic/attach_notes_document_state.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/notes_documents/widgets/widgets.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class AttachNotesDocumentsView extends StatelessWidget {
  final AttachDocumentArgs? args;

  const AttachNotesDocumentsView({super.key, this.args});

  void _onStatusChanged(BuildContext context, AttachNotesDocumentsState state) {
    if (state.status case ProgressStatusSuccess<ScheduleTaskResponse?>(result: final updatedTask)) {
      showSuccessMessage(context: context, content: AppLocalizations.of(context).taskUpdatedSuccessfully);

      if (context.mounted) {
        context.pop(updatedTask ?? true);
      }
    } else if (state.status case ProgressStatusFailed(error: final err)) {
      showErrorMessage(context: context, content: _errorMessage(err ??Object(), AppLocalizations.of(context)));
    }
  }

  String _errorMessage(Object error, AppLocalizations l10n) {
    if (error is InvalidResponseException) {
      final validationErrors = error.errors;
      if (validationErrors != null && validationErrors.isNotEmpty) {
        return validationErrors.values.map((value) => value.toString()).join('\n');
      }

      final message = error.message?.trim();
      if (message != null && message.isNotEmpty) {
        return message;
      }
    }

    if (error is RequestProcessingException) {
      return error.message;
    }

    return l10n.unknownErrorDescription;
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => AttachNotesDocumentsCubit(
        attachDocumentArgs: args,
        amazonRepository: RepositoryProvider.of(context),
        taskRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: BlocListener<AttachNotesDocumentsCubit, AttachNotesDocumentsState>(
        listenWhen: (prev, curr) => prev.status != curr.status,
        listener: _onStatusChanged,
        child: _AttachNotesDocumentsView(taskId: args?.taskId ?? ''),
      ),
    );
  }
}

class _AttachNotesDocumentsView extends StatefulWidget {
  final String taskId;

  const _AttachNotesDocumentsView({required this.taskId});

  @override
  State<_AttachNotesDocumentsView> createState() => _AttachNotesDocumentsViewState();
}

class _AttachNotesDocumentsViewState extends State<_AttachNotesDocumentsView> {
  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;

    return Scaffold(
      bottomNavigationBar: BottomButtonView(
        child: BlocSelector<AttachNotesDocumentsCubit, AttachNotesDocumentsState, bool>(
          selector: (state) => state.status is ProgressStatusProcessing,
          builder: (context, isSubmitting) {
            return ElevatedButton(
              style: ElevatedButtonPrimaryStyle(context),
              onPressed: isSubmitting
                  ? null
                  : () async {
                      final cubit = context.read<AttachNotesDocumentsCubit>();
                      await cubit.attachNotesDocuments(taskId: widget.taskId);
                      if (!context.mounted) return;
                      final current = cubit.state;
                      if (current.requiresCompletionDetails && !current.hasDocuments) {
                        showErrorMessage(
                          context: context,
                          content: context.localizations.pleaseSelectDocument,
                        );
                      }
                    },
              child: Text(localizations.submit, style: TextStyle(color: context.colorScheme.onPrimary)),
            );
          },
        ),
      ),
      appBar: CustomAppBar(title: localizations.updateTask),

      body: CustomScrollView(
        slivers: [
          SliverSafeArea(
            minimum: const EdgeInsets.all(Spacing.large),
            sliver: SliverToBoxAdapter(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Center(
                    child: ConstrainedBox(
                      constraints: LayoutConstraints.forms,
                      child: const Form(child: AttachNotesDocumentsForm()),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
