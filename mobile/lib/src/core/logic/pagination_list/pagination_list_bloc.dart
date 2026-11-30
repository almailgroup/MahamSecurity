import 'package:bloc_concurrency/bloc_concurrency.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/utils/constants.dart';

abstract base class PaginationListBloc<T extends Object?>
    extends BaseBloc<PaginationListEvent, PaginationListState<T>> {
  PaginationListBloc(super.initialState, {this.pageSize = AppConstants.pageSize}) {
    on<RefreshPaginationList>(onRefreshPaginationList, transformer: droppable());
    on<LoadMorePaginationList>(onLoadMorePaginationList, transformer: droppable());
    on<FetchPaginationList>(onFetchPaginationList, transformer: restartable());
    Future.microtask(() {
      add(const FetchPaginationList(isLoadMore: false));
    });
  }

  @protected
  final int pageSize;

  @protected
  Future<void> onRefreshPaginationList(RefreshPaginationList event, Emitter<PaginationListState<T>> emit) async {
    if (!event.showLoader) {
      final result = await processRequest(
        () => fetchListData(1),
        errorHandler: (error, [stackTrace]) => emit(state.copyWith(error: error, loading: false)),
      );
      if (result == null) return;
      emit(PaginationListState<T>(data: result, reachAtEnd: result.length < pageSize, loading: false));
      return;
    }

    emit(PaginationListState<T>(loading: true));
    add(const FetchPaginationList());
  }

  @protected
  Future<void> onLoadMorePaginationList(LoadMorePaginationList event, Emitter<PaginationListState<T>> emit) async {
    if (state.reachAtEnd || state.loading || pageSize <= 0) return;

    // The next unseen server row sits at this index. Rounding up to the next
    // page after a delete skips that row, or repeats a page already loaded.
    final startPage = (state.data.length ~/ pageSize) + 1;
    if (state.data.length % pageSize == 0) {
      final result = await processRequest(
        () => fetchListData(startPage),
        errorHandler: (error, [stackTrace]) => emit(state.copyWith(error: error, loading: false)),
      );
      if (result == null) return;
      emit(
        state.copyWith(
          data: _appendUnseen(state.data, result),
          reachAtEnd: result.length < pageSize,
          loading: false,
        ),
      );
      return;
    }

    await _loadMoreFromOffset(emit, startPage);
  }

  /// The list is no longer a full page, so the following page overlaps rows
  /// already shown. Keep reading until one new page of unseen rows is found.
  Future<void> _loadMoreFromOffset(Emitter<PaginationListState<T>> emit, int startPage) async {
    final additions = <T>[];
    final seen = _keysOf(state.data);
    var page = startPage < 1 ? 1 : startPage;
    var reachedEnd = false;

    for (var scans = 0; additions.length < pageSize && !reachedEnd && scans < 50; scans++) {
      final result = await processRequest(
        () => fetchListData(page),
        errorHandler: (error, [stackTrace]) => emit(state.copyWith(error: error, loading: false)),
      );
      if (result == null) return;
      if (result.isEmpty || result.length < pageSize) reachedEnd = true;

      for (final item in result) {
        if (!seen.add(_itemKey(item))) continue;
        additions.add(item);
        if (additions.length == pageSize) break;
      }
      page++;
    }

    emit(
      state.copyWith(
        data: List<T>.from(state.data)..addAll(additions),
        reachAtEnd: reachedEnd && additions.length < pageSize,
        loading: false,
      ),
    );
  }

  Future<void> onFetchPaginationList(FetchPaginationList event, Emitter<PaginationListState<T>> emit) async {
    final result = await processRequest(
      () => fetchListData(1),
      loadingHandler: (value) {
        if (value) {
          emit(state.copyWith(loading: true));
        }
      },
      errorHandler: (error, [stackTrace]) => emit(state.copyWith(error: error, loading: false)),
    );
    if (result != null) {
      emit(
        state.copyWith(
          data: result,
          reachAtEnd: result.length < pageSize,
          loading: false,
        ),
      );
    } else {
      emit(state.copyWith(loading: false));
    }
  }

  List<T> _appendUnseen(List<T> current, List<T> incoming) {
    final seen = _keysOf(current);
    final next = List<T>.from(current);
    for (final item in incoming) {
      if (seen.add(_itemKey(item))) next.add(item);
    }
    return next;
  }

  Set<Object> _keysOf(List<T> items) => {for (final item in items) _itemKey(item)};

  Object _itemKey(T item) {
    if (item == null) return identityHashCode(item);
    try {
      final Object? id = (item as dynamic).id as Object?;
      if (id != null) return id;
    } catch (_) {}
    return identityHashCode(item);
  }

  Future<List<T>> fetchListData(int page);
}
