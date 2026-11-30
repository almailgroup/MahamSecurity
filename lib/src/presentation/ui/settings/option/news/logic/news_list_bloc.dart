import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/repository/news_repository.dart';
import 'package:security_saas/src/data/services/network/response/news_response_data.dart';
import 'package:security_saas/src/presentation/ui/settings/option/news/logic/news_list_event.dart';
import 'package:security_saas/src/presentation/ui/settings/option/news/logic/news_list_state.dart';
import 'package:security_saas/src/utils/enum.dart';

base class NewsListBloc extends PaginationListBloc<NewsData> {
  NewsListBloc(
    super.initialState, {
    required this.newsRepository,
    required this.loadingHandler,
    NewsListType initialType = NewsListType.assigned,
  }) : type = initialType {
    on<ChangeNewsListType>(_onChangeType);
    on<SearchNewsList>(_onSearch);
    on<DebouncedSearchNewsList>(_performSearch);
    on<FilterNewsEvent>(_onFilterNews);
    on<ClearNewsFilters>(_onClearFilters);
    on<ChangeNewsStatusFilter>(_onChangeStatusFilter);
    on<ChangeNewsStatus>(_onChangeStatus);
    on<DeleteNewsList>(_onDelete);
  }

  final NewsRepository newsRepository;
  final LoadingHandler loadingHandler;
  NewsListType type;

  Timer? _debounce;
  String? search;
  int? targetTypeFilter;
  int? statusFilter;

  bool get isFilterApplied => targetTypeFilter != null || statusFilter != null;

  @override
  Future<List<NewsData>> fetchListData(int page) async {
    final result = await newsRepository.getNewsList(
      page: page,
      type: type.value,
      status: statusFilter,
      targetType: targetTypeFilter,
      search: search,
    );
    return _applyClientFilters(result);
  }

  List<NewsData> _applyClientFilters(List<NewsData> list) {
    var result = list;
    if (targetTypeFilter != null) {
      result = result.where((e) {
        if (targetTypeFilter == 5) {
          return e.targetType == 5 || e.targetType == 7;
        }
        if (targetTypeFilter == 3) {
          return e.targetType == 3 || e.targetType == 1;
        }
        if (targetTypeFilter == 6) {
          return e.targetType == 6;
        }
        if (targetTypeFilter == 8) {
          return e.targetType == 8 || e.targetType == 2;
        }
        return e.targetType == targetTypeFilter;
      }).toList();
    }
    if (statusFilter != null) {
      result = result.where((e) => e.status == statusFilter).toList();
    }
    return result;
  }

  void _onChangeType(ChangeNewsListType event, Emitter<PaginationListState<NewsData>> emit) {
    if (type == event.type) return;
    type = event.type;
    add(const RefreshPaginationList());
  }

  void _onFilterNews(FilterNewsEvent event, Emitter<PaginationListState<NewsData>> emit) {
    targetTypeFilter = event.targetType;
    statusFilter = event.status;
    emit(NewsListState(
      loading: true,
      targetTypeFilter: targetTypeFilter,
      statusFilter: statusFilter,
    ));
    add(const FetchPaginationList());
  }

  void _onClearFilters(ClearNewsFilters event, Emitter<PaginationListState<NewsData>> emit) {
    targetTypeFilter = null;
    statusFilter = null;
    emit(const NewsListState(loading: true));
    add(const FetchPaginationList());
  }

  void _onChangeStatusFilter(ChangeNewsStatusFilter event, Emitter<PaginationListState<NewsData>> emit) {
    if (event.selectStatus.isNullOrEmpty) return;
    final activeStatus = ActiveStatus.values.firstWhereOrNull((element) => element.getLocalizedValue() == event.selectStatus);
    statusFilter = activeStatus == ActiveStatus.all ? null : activeStatus?.value;
    add(const RefreshPaginationList());
  }

  void _onSearch(SearchNewsList event, Emitter<PaginationListState<NewsData>> emit) {
    search = event.query.trim().toLowerCase();
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 400), () {
      add(const DebouncedSearchNewsList());
    });
  }

  void _performSearch(DebouncedSearchNewsList event, Emitter<PaginationListState<NewsData>> emit) {
    emit(state.copyWith(loading: true, error: null));
    add(const FetchPaginationList());
  }

  Future<void> _onChangeStatus(ChangeNewsStatus event, Emitter<PaginationListState<NewsData>> emit) async {
    try {
      await processRequest(
        () => newsRepository.changeNewsStatus(event.id),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      final list = List<NewsData>.from(state.data);
      final current = list[event.index];
      list[event.index] = current.copyWith(
        status: current.status == 1 ? ActiveStatus.inactive.value : ActiveStatus.active.value,
      );
      emit(state.copyWith(data: list));
      event.callback?.call();
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  Future<void> _onDelete(DeleteNewsList event, Emitter<PaginationListState<NewsData>> emit) async {
    try {
      await processRequest(
        () => newsRepository.deleteNews(event.id),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      final list = List<NewsData>.from(state.data)..removeWhere((element) => element.id == event.id);
      emit(state.copyWith(data: list));
      event.callback();
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  @override
  Future<void> close() {
    _debounce?.cancel();
    return super.close();
  }
}

