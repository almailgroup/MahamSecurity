import 'dart:async';
import 'package:hydrated_bloc/hydrated_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/services/network/response/response.dart';
import 'package:security_saas/src/presentation/ui/profile/options/mark_or_note/logic/mark_or_note_event.dart';

base class MarkOrNoteBloc extends PaginationListBloc<NoteResponse> with HydratedMixin {
  MarkOrNoteBloc(super.initialState, {required this.guardRepository, required this.loadingHandler}) {
    hydrate();
    on<DeleteNoteData>(_onDeleteNoteData);
  }

  final GuardRepository guardRepository;
  final LoadingHandler loadingHandler;

  /// fetch note list
  @override
  Future<List<NoteResponse>> fetchListData(int page) => guardRepository.getNotes(limit: pageSize, page: page);

  Future<void> _onDeleteNoteData(DeleteNoteData event, Emitter<PaginationListState<NoteResponse>> emit) async {
    try {
      final result = await processRequest(
        () => guardRepository.deleteNote(id: event.id),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      if (result ?? false) {
        deleteData(emit, event.id);
        event.callback();
      }
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  /// delete locally from list
  void deleteData(Emitter<PaginationListState> emit, String id) {
    final List<NoteResponse> list = List.from(state.data);
    list.removeWhere((element) => element.id == id);
    emit(state.copyWith(data: list));
  }

  @override
  PaginationListState<NoteResponse>? fromJson(Map<String, dynamic> json) {
    try {
      if (json['data'] != null) {
        final data = (json['data'] as List).map((e) => NoteResponse.fromJson(e as Map<String, dynamic>)).toList();
        return state.copyWith(data: data);
      }
    } catch (_) {}
    return null;
  }

  @override
  Map<String, dynamic>? toJson(PaginationListState<NoteResponse> state) {
    return {
      'data': state.data.map((e) => e.toJson()).toList(),
    };
  }
}
