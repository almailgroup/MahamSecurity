import 'package:security_saas/src/core/base/base_bloc.dart';

import 'mark_or_note_event.dart';
import 'mark_or_note_state.dart';

base class MarkOrNoteBloc extends BaseBloc<MarkOrNoteEvent, MarkOrNoteState> {
  MarkOrNoteBloc() : super(MarkOrNoteState());
}
