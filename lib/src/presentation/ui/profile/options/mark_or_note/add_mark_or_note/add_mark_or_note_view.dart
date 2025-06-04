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
import 'package:security_saas/src/presentation/ui/profile/options/mark_or_note/add_mark_or_note/logic/add_mark_or_note_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/mark_or_note/add_mark_or_note/widgets/widgets.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import 'logic/add_mark_or_note_cubit.dart';

enum NotesType {
  add('Add'),
  edit('Edit');

  final String? value;

  const NotesType(this.value);
}

class AddMarkOrNoteArgs {
  final String? moduleType;
  final String? noteId;
  final String? title;
  final String? description;
  final String? date;

  const AddMarkOrNoteArgs({this.noteId, this.title, this.description, this.date, this.moduleType});

  Map<String, dynamic> toMap() {
    return {'moduleType': moduleType, 'noteId': noteId, 'title': title, 'description': description, 'date': date};
  }

  factory AddMarkOrNoteArgs.fromMap(Map<String, dynamic> map) {
    return AddMarkOrNoteArgs(
      moduleType: map['moduleType'] as String,
      noteId: map['noteId'] as String,
      title: map['title'] as String,
      description: map['description'] as String,
      date: map['date'] as String,
    );
  }
}

class AddMarkOrNoteView extends StatelessWidget {
  final AddMarkOrNoteArgs? args;

  const AddMarkOrNoteView({super.key, this.args});

  Future<void> _onStatusChanged(BuildContext context, AddMarkOrNoteState state) async {
    if (state.status case ProgressStatusSuccess<bool>()) {
      args?.moduleType == NotesType.add.value
          ? showSuccessMessage(context: context, content: AppLocalizations.of(context).noteAddedSuccessfully)
          : showSuccessMessage(context: context, content: AppLocalizations.of(context).noteUpdatedSuccessfully);
      if (context.mounted) context.pop(true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (context) => AddMarkOrNoteCubit(
            guardRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
            noteId: args?.noteId,
            title: args?.title,
            date: args?.date,
            description: args?.description,
            moduleType: args?.moduleType ?? '',
          ),
      child: BlocListener<AddMarkOrNoteCubit, AddMarkOrNoteState>(
        listenWhen: (previous, current) => previous.status != current.status,
        listener: _onStatusChanged,
        child: const _AddOrMarkNoteView(),
      ),
    );
  }
}

class _AddOrMarkNoteView extends StatefulWidget {
  const _AddOrMarkNoteView();

  @override
  State<_AddOrMarkNoteView> createState() => _AddOrMarkNoteViewState();
}

class _AddOrMarkNoteViewState extends State<_AddOrMarkNoteView> {
  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final state = context.read<AddMarkOrNoteCubit>().state;
    return Scaffold(
      bottomNavigationBar: BottomButtonView(
        child: BlocSelector<AddMarkOrNoteCubit, AddMarkOrNoteState, bool>(
          selector: (state) => state.isValid,
          builder: (context, isValid) {
            return ElevatedButton(
              onPressed: (!isValid) ? null : context.read<AddMarkOrNoteCubit>().onAddNotes,
              style: ElevatedButtonPrimaryStyle(context),
              child: Text(
                context.read<AddMarkOrNoteCubit>().state.moduleType == NotesType.add.value ? l10n.create : l10n.update,
                style: context.textTheme.labelLarge?.copyWith(color: context.colorScheme.onPrimary),
              ),
            );
          },
        ),
      ),
      appBar: CustomAppBar(title: state.moduleType == NotesType.add.value ? l10n.addMarkOrNote : l10n.editMarkOrNote),
      body: SingleChildScrollView(
        padding: PaddingValue.large,
        child: Form(
          child: AddMarkNoteFrom(
            title: state.title.value,
            date: state.date.value,
            description: state.description.value,
          ),
        ),
      ),
    );
  }
}
