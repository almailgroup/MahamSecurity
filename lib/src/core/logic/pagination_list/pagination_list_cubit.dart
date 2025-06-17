// import 'dart:ui';
//
// import 'package:flutter/material.dart';
// import 'package:security_saas/src/core/base/base_cubit.dart';
// import 'package:security_saas/src/core/base/base_state.dart';
// import 'package:security_saas/src/utils/log.dart';
//
// abstract class ListCubit<S extends ListState> extends BaseCubit<S> {
//   ListCubit(super.context, super.initialState);
//
//   @mustCallSuper
//   Future<void> fetchList({VoidCallback? onRefresh});
// }
//
// abstract class PaginatedListCubit<S extends PaginationListState<T>, T extends Object?> extends ListCubit<S> {
//   PaginatedListCubit(super.context, super.initialState);
//
//   @mustCallSuper
//   bool onScrollNotification(UserScrollNotification notification) {
//     if (notification.metrics.pixels >= notification.metrics.maxScrollExtent) onScrollToEnd();
//     return false;
//   }
//
//   @mustCallSuper
//   Future<void> onScrollToEnd() async {
//     if (state.data.isEmpty) return;
//     if (state.loading || state.reachAtEnd) return;
//     emit(state.copyWith(loading: true) as S);
//     onLoadMore();
//   }
//
//   @mustCallSuper
//   Future<void> onRefresh({VoidCallback? onPageRefresh}) async {
//     if (state.loading) return;
//     // emit(state.toggleRefresh(true) as S);
//     return fetchList(
//       onRefresh: () {
//         // emit(state.toggleRefresh(false) as S);
//         onPageRefresh?.call();
//         resetList();
//       },
//     );
//   }
//
//   Future<void> getList() async {
//     resetList();
//     fetchList();
//   }
//
//
//   @mustCallSuper
//   void resetList() {
//     Log.success('––––– Refresh list –––––');
//     emit(
//       state.copyWith(
//         data: <T>[],
//       ) as S,
//     );
//   }
//
//   Future<void> onLoadMore() {
//     return fetchList();
//   }
// }