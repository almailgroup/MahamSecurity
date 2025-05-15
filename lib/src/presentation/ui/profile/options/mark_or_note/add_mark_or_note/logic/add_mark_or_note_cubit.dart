import 'package:security_saas/src/core/base/base_cubit.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';

import 'add_mark_or_note_state.dart';

final class AddMarkOrNoteCubit extends BaseCubit<AddMarkOrNoteState> {
  AddMarkOrNoteCubit({
    // required VisitorRepository visitorRepository,
    required LoadingHandler loadingHandler,
    this.title,
    this.description,
    this.date,
    required this.moduleType,
  }) : /*_visitorRepository = visitorRepository,*/
       _loadingHandler = loadingHandler,
       super(
         AddMarkOrNoteState(
           title: ExtraInput.pure(title ?? ''),
           description: ExtraInput.pure(description ?? ''),
           date: ExtraInput.pure(date ?? ''),
           moduleType: moduleType,
         ),
       );
  final LoadingHandler _loadingHandler;
  final String? title;
  final String? description;
  final String? date;
  final String moduleType;

  // @override
  // void onCreate() {
  //   super.onCreate();
  // }
  void onTitleChanged(String value) {
    emit(state.copyWith(title: ExtraInput.dirty(value)));
  }

  void onDescriptionChanged(String value) {
    emit(state.copyWith(description: ExtraInput.dirty(value)));
  }

  void onDateChanged(String value) {
    emit(state.copyWith(date: ExtraInput.dirty(value)));
  }
}
