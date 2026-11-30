import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/services/network/request/notes.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'add_mark_or_note_state.dart';

final class AddMarkOrNoteCubit extends BaseCubit<AddMarkOrNoteState> {
  AddMarkOrNoteCubit({
    required GuardRepository guardRepository,
    required LoadingHandler loadingHandler,
    this.noteId,
    this.title,
    this.description,
    this.date,
    required this.moduleType,
  }) : _guardRepository = guardRepository,
       _loadingHandler = loadingHandler,
       super(
         AddMarkOrNoteState(
           title: ExtraInput.pure(title ?? ''),
           description: ExtraInput.pure(description ?? ''),
           date: ExtraInput.pure(date ?? ''),
           moduleType: moduleType,
         ),
       );
  final GuardRepository _guardRepository;
  final LoadingHandler _loadingHandler;
  final String? noteId;
  final String? title;
  final String? description;
  final String? date;
  final String moduleType;

  void onTitleChanged(String value) {
    emit(state.copyWith(title: ExtraInput.dirty(value, atleastOneLetter: true)));
  }

  void onDescriptionChanged(String value) {
    emit(state.copyWith(description: ExtraInput.dirty(value, atleastOneLetter: true)));
  }

  void onDateChanged(String value) {
    emit(state.copyWith(date: ExtraInput.dirty(value)));
  }

  Future<void> onAddNotes() async {
    emit(state.copyWith(status: const ProgressStatus.processing()));
    try {
      final result = await processRequest(
        () => _guardRepository.noteAddUpdate(
          request: NotesRequest(
            noteId: state.moduleType == NotesType.add.value ? null : noteId,
            title: state.title.value.trim(),
            description: state.description.value.trim(),
            date: state.date.value,
          ),
        ),
        loadingHandler: _loadingHandler.handleLoading,
      );
      if (result ?? false) {
        emit(state.copyWith(status: const ProgressStatus.success(true)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }
}
