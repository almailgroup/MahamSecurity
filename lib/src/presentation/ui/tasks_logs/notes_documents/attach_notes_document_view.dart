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
import 'package:security_saas/src/presentation/ui/tasks_logs/notes_documents/logic/attach_notes_document_cubit.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/notes_documents/logic/attach_notes_document_state.dart';
import 'package:security_saas/src/presentation/ui/tasks_logs/notes_documents/widgets/widgets.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import 'package:security_saas/src/utils/log.dart';

class AttachNotesDocumentsView extends StatelessWidget {
  final AttachDocumentArgs? args;

  const AttachNotesDocumentsView({super.key, this.args});

  void _onStatusChanged(BuildContext context, AttachNotesDocumentsState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      showSuccessMessage(context: context, content: AppLocalizations.of(context).attachedSuccessfully);

      if (context.mounted) {
        context.pop(true);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    Log.debug('args====>${args?.notes}');
    return BlocProvider(
      create:
          (context) => AttachNotesDocumentsCubit(
            attachDocumentArgs: args,
            userRepository: RepositoryProvider.of(context),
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
          selector: (state) => state.isValid,
          builder: (context, isValid) {
            return ElevatedButton(
              style: ElevatedButtonPrimaryStyle(context),
              onPressed:
                  !isValid
                      ? null
                      : () async {
                        await context.read<AttachNotesDocumentsCubit>().attachNotesDocuments(taskId: widget.taskId);
                      },
              child: Text(localizations.attach, style: TextStyle(color: context.colorScheme.onPrimary)),
            );
          },
        ),
      ),
      appBar:  CustomAppBar(title: localizations.attachNotesAndDocuments),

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
