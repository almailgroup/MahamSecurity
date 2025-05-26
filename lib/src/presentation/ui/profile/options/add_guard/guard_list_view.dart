import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/guard_response_data.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/logic/guard_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/widgets/widgets.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import 'logic/guard_list_bloc.dart';

class GuardListScreen extends StatelessWidget {
  const GuardListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (context) => GuardListBloc(
            const GuardListState(),
            guardRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
          ),
      child: const _GuardListScreen(),
    );
  }
}

class _GuardListScreen extends StatefulWidget {
  const _GuardListScreen();

  @override
  State<_GuardListScreen> createState() => _GuardListScreenState();
}

class _GuardListScreenState extends State<_GuardListScreen> {
  @override
  Widget build(BuildContext context) {
    final list = context.select<GuardListBloc, List<GuardResponseData>>((value) => value.state.data);
    final mediaQueryPadding = context.mediaQueryPadding;
    /* final localizations = context.localizations;

    bool showPlaceholders = context.select<GuardListBloc, bool>(
      (value) => !value.state.loading && !value.state.hasData,
    );*/

    return Scaffold(
      appBar: CustomAppBar(
        title: 'Guard List',
        action: [
          IconButton(onPressed: () => context.push('${context.currentPath}/guard-entry'), icon: const Icon(Icons.add)),
        ],
      ),
      body:
      /*showPlaceholders
              ? EmptyStateView<GuardListBloc>(
                onRetry: () => context.read<GuardListBloc>().add(const FetchGuardList()),
                placeholder: SafeArea(
                  minimum: const EdgeInsets.all(Spacing.xLarge),
                  child: EmptyDataView(
                    icon: LottieBuilder.asset(LottieFiles.notifications, height: 200, fit: BoxFit.cover),
                    title: localizations.emptyGuardTitle,
                    description: localizations.emptyGuardDescription,
                  ),
                ),
              )
              :*/
      SafeArea(
        top: false,
        child: Scrollbar(
          child: RefreshIndicator(
            displacement: mediaQueryPadding.top + Spacing.small,
            onRefresh: () {
              context.read<GuardListBloc>().add(const RefreshPaginationList());
              return Future.value();
            },
            child: LoadMoreListener(
              onScrollToEnd: () => context.read<GuardListBloc>().add(const LoadMorePaginationList()),
              child: Builder(
                builder: (context) {
                  return CustomScrollView(
                    slivers: [
                      const SliverGap(Spacing.large),
                      SliverGuardList(
                        itemCount: list.length,
                        itemBuilder:
                            (context, index) => GuardItemView(
                              data: list[index],
                              onTapDelete: () {
                                onDeleteGuard(context, onTap: () {
                                  context.pop();
                                  context.read<GuardListBloc>().onDeleteGuard(guardId: list[index].id ?? '');
                                });
                              },
                              onTapEdit: () {
                                onEditGuard(context, onTap: (){
                                  context.pop();
                                  context.push(
                                    '${context.currentPath}/guard-entry',
                                    extra: GuardResponseData(
                                      id: list[index].id,
                                      name: list[index].name,
                                      email: list[index].email,
                                      mobile: list[index].mobile,
                                      profileImage: list[index].profileImage,
                                      isActive: list[index].isActive,
                                      address: list[index].address,
                                      createdAt: list[index].createdAt,
                                      guard: list[index].guard,
                                      guardType: list[index].guardType,
                                      guardDocuments: list[index].guardDocuments,
                                    ),
                                  );

                                });
                              },
                            ),
                      ),
                      Builder(
                        builder: (context) {
                          final loading = context.select<GuardListBloc, bool>((value) => value.state.loading);

                          return SliverVisibility(
                            visible: loading,
                            sliver: SliverMainAxisGroup(
                              slivers: <Widget>[
                                if (list.isNotEmpty) const SliverGap(Spacing.normal),
                                SliverGuardList(
                                  itemCount: 10,
                                  itemBuilder: (context, index) => const GuardItemShimmer(),
                                ),
                              ],
                            ),
                          );
                        },
                      ),
                      SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                    ],
                  );
                },
              ),
            ),
          ),
        ),
      ),
    );
  }
}
