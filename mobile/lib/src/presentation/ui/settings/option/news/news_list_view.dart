import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/repository/news_repository.dart';
import 'package:security_saas/src/data/services/network/response/news_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/news/logic/news_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/settings/option/news/logic/news_list_event.dart';
import 'package:security_saas/src/presentation/ui/settings/option/news/logic/news_list_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/news/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

// ===========================================================================
// Company News View (Create News - type = 'created')
// ===========================================================================

class CompanyNewsView extends StatelessWidget {
  const CompanyNewsView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => NewsListBloc(
        const NewsListState(),
        newsRepository: RepositoryProvider.of<NewsRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
        initialType: NewsListType.created,
      )..add(const RefreshPaginationList()),
      child: const _CompanyNewsView(),
    );
  }
}

class _CompanyNewsView extends StatefulWidget {
  const _CompanyNewsView();

  @override
  State<_CompanyNewsView> createState() => _CompanyNewsViewState();
}

class _CompanyNewsViewState extends State<_CompanyNewsView> {
  late final TextEditingController _searchController;

  @override
  void initState() {
    _searchController = TextEditingController();
    super.initState();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final list = context.select<NewsListBloc, List<NewsData>>((b) => b.state.data);
    final loading = context.select<NewsListBloc, bool>((b) => b.state.loading);
    final mediaQueryPadding = context.mediaQueryPadding;
    final localizations = context.localizations;
    final bloc = context.read<NewsListBloc>();
    final userType = UserType.fromValue(context.select<UserProfileBloc, int?>((value) => value.state.data?.userType));
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final isCompanyRole = userType == UserType.companyRole;
    final canView = !isCompanyRole || rolePermissionList.contains(RolePermissionEnum.newsCreateList.key);
    final canAdd = canView && (!isCompanyRole || rolePermissionList.contains(RolePermissionEnum.addNews.key));
    final canEdit = !isCompanyRole || rolePermissionList.contains(RolePermissionEnum.editNews.key);
    final canDelete = !isCompanyRole || rolePermissionList.contains(RolePermissionEnum.deleteNews.key);
    final canUpdateStatus = canView && (!isCompanyRole || rolePermissionList.contains(RolePermissionEnum.newsStatus.key));

    if (!canView) {
      return Scaffold(
        appBar: CustomAppBar(title: localizations.createNews),
        body: const AccessDeniedView(),
      );
    }

    return Scaffold(
      appBar: CustomAppBar(title: localizations.createNews),
      floatingActionButton: canAdd
          ? CommonFloatingButton(
              onPressed: () => context.push('${context.currentPath}/add-news').then((value) {
                if (value == true && context.mounted) {
                  bloc.add(const RefreshPaginationList());
                }
              }),
            )
          : null,
      body: SafeArea(
        top: false,
        child: RefreshIndicator(
          displacement: mediaQueryPadding.top + Spacing.small,
          onRefresh: () {
            bloc.add(const RefreshPaginationList());
            return Future.value();
          },
          child: LoadMoreListener(
            onScrollToEnd: () => bloc.add(const LoadMorePaginationList()),
            child: Column(
              children: [
                // ── Search + Filter Button ─────────────────────────────────
                Padding(
                  padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.xMedium, Spacing.large, Spacing.medium),
                  child: BlocSelector<NewsListBloc, PaginationListState<NewsData>, bool>(
                    selector: (_) => bloc.isFilterApplied,
                    builder: (context, isFilterApplied) {
                      return SearchTextField(
                        controller: _searchController,
                        hasActiveFilter: isFilterApplied,
                        onChanged: (value) => bloc.add(SearchNewsList(value)),
                        onTapFilter: () async {
                          final result = await showNewsFilterDialog(
                            context: context,
                            selectedTargetType: bloc.targetTypeFilter,
                            selectedStatus: bloc.statusFilter,
                            onClearFilter: isFilterApplied ? () => bloc.add(const ClearNewsFilters()) : null,
                          );

                          if (result != null) {
                            bloc.add(
                              FilterNewsEvent(
                                targetType: result['targetType'] as int?,
                                status: result['status'] as int?,
                              ),
                            );
                          }
                        },
                      );
                    },
                  ),
                ),

                Expanded(
                  child: Builder(
                    builder: (_) {
                      if (loading && list.isEmpty) {
                        return _buildShimmer();
                      } else if (list.isEmpty) {
                        return _buildEmpty(localizations);
                      }
                      return Scrollbar(
                        child: CustomScrollView(
                          slivers: [
                            SliverSafeArea(
                              top: false,
                              bottom: false,
                              minimum: const EdgeInsets.symmetric(horizontal: Spacing.large),
                              sliver: SliverList.separated(
                                itemCount: list.length,
                                separatorBuilder: (_, _) => const Gap(Spacing.large),
                                itemBuilder: (context, index) {
                                  final item = list[index];
                                  return NewsItemWidget(
                                    data: item,
                                    showActions: canUpdateStatus || canEdit || canDelete,
                                    showStatusButton: canUpdateStatus,
                                    showEditButton: canEdit,
                                    showDeleteButton: canDelete,
                                    onTapToggleStatus: () => onToggleNewsStatus(
                                      context,
                                      isActive: item.status == ActiveStatus.active.value || item.status == 1,
                                      onTap: () {
                                        context.pop();
                                        bloc.add(
                                          ChangeNewsStatus(item.id ?? '', index, () {
                                            showSuccessMessage(
                                              context: context,
                                              content: localizations.statusChanged,
                                            );
                                          }),
                                        );
                                      },
                                    ),
                                    onTapEdit: () =>
                                        context.push('${context.currentPath}/add-news', extra: item).then((value) {
                                          if (value == true && context.mounted) {
                                            bloc.add(const RefreshPaginationList());
                                          }
                                        }),
                                    onTapDelete: () => showDeleteNewsDialog(
                                      context,
                                      onConfirm: () {
                                        context.pop();
                                        bloc.add(
                                          DeleteNewsList(item.id ?? '', () {
                                            showSuccessMessage(
                                              context: context,
                                              content: localizations.newsDeletedSuccessfully,
                                            );
                                          }),
                                        );
                                      },
                                    ),
                                  );
                                },
                              ),
                            ),
                            _buildBottomLoader(list),
                            SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                          ],
                        ),
                      );
                    },
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildShimmer() {
    return ListView.separated(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
      itemCount: 6,
      physics: const NeverScrollableScrollPhysics(),
      shrinkWrap: true,
      itemBuilder: (_, _) => const NewsItemShimmer(showActions: true),
      separatorBuilder: (_, _) => const Gap(Spacing.large),
    );
  }

  Widget _buildEmpty(AppLocalizations l10n) {
    return Center(
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        child: EmptyDataView(
          icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
          title: l10n.noNewsFound,
          description: l10n.addNewsText,
        ),
      ),
    );
  }

  Widget _buildBottomLoader(List<NewsData> list) {
    return Builder(
      builder: (context) {
        final reachAtEnd = context.select<NewsListBloc, bool>((b) => b.state.reachAtEnd);
        final showLoader = !reachAtEnd && list.isNotEmpty;
        return SliverVisibility(
          visible: showLoader,
          sliver: const SliverMainAxisGroup(
            slivers: [
              SliverPadding(
                padding: EdgeInsetsDirectional.symmetric(vertical: Spacing.xSmall),
                sliver: SliverToBoxAdapter(child: LoadingIndicator(size: 30)),
              ),
            ],
          ),
        );
      },
    );
  }
}

// ===========================================================================
// My News View (Assigned News - type = 'assigned')
// ===========================================================================

class MyNewsView extends StatelessWidget {
  const MyNewsView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => NewsListBloc(
        const NewsListState(),
        newsRepository: RepositoryProvider.of<NewsRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
        initialType: NewsListType.assigned,
      )..add(const RefreshPaginationList()),
      child: const _MyNewsView(),
    );
  }
}

class _MyNewsView extends StatefulWidget {
  const _MyNewsView();

  @override
  State<_MyNewsView> createState() => _MyNewsViewState();
}

class _MyNewsViewState extends State<_MyNewsView> {
  late final TextEditingController _searchController;

  @override
  void initState() {
    super.initState();
    _searchController = TextEditingController();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final mediaQueryPadding = context.mediaQueryPadding;
    final bloc = context.read<NewsListBloc>();

    return Scaffold(
      appBar: CustomAppBar(title: l10n.myNews),
      body: SafeArea(
        top: false,
        child: RefreshIndicator(
          displacement: mediaQueryPadding.top + Spacing.small,
          onRefresh: () async => bloc.add(const RefreshPaginationList()),
          child: LoadMoreListener(
            onScrollToEnd: () => bloc.add(const LoadMorePaginationList()),
            child: Column(
              children: [
                // ── Search Field Header ──────────────────────────────────
                Padding(
                  padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.xMedium, Spacing.large, Spacing.medium),
                  child: SearchTextField(controller: _searchController, onChanged: (q) => bloc.add(SearchNewsList(q))),
                ),

                // ── Body (Shimmer / Empty / Assigned List) ──────────────────
                Expanded(
                  child: BlocBuilder<NewsListBloc, PaginationListState<NewsData>>(
                    builder: (context, state) {
                      final list = state.data;

                      // ── Loading shimmer ──────────────────────────────────
                      if (state.loading && list.isEmpty) {
                        return _buildShimmer();
                      }

                      // ── Empty state ──────────────────────────────────────
                      if (list.isEmpty) {
                        return _buildEmpty(l10n);
                      }

                      // ── List ─────────────────────────────────────────────
                      return Scrollbar(
                        child: CustomScrollView(
                          slivers: [
                            SliverSafeArea(
                              top: false,
                              bottom: false,
                              minimum: const EdgeInsets.symmetric(horizontal: Spacing.large),
                              sliver: SliverList.separated(
                                itemCount: list.length,
                                separatorBuilder: (_, _) => const Gap(Spacing.large),
                                itemBuilder: (_, index) => NewsItemWidget(
                                  data: list[index],
                                  showActions: false,
                                  onTapEdit: () {},
                                  onTapDelete: () {},
                                ),
                              ),
                            ),
                            _buildBottomLoader(state),
                            SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                          ],
                        ),
                      );
                    },
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildShimmer() {
    return ListView.separated(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
      itemCount: 6,
      physics: const NeverScrollableScrollPhysics(),
      shrinkWrap: true,
      itemBuilder: (_, _) => const NewsItemShimmer(showActions: false),
      separatorBuilder: (_, _) => const Gap(Spacing.large),
    );
  }

  Widget _buildEmpty(AppLocalizations l10n) {
    return Center(
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        child: EmptyDataView(
          icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
          title: l10n.noNewsFound,
          description: '',
        ),
      ),
    );
  }

  Widget _buildBottomLoader(PaginationListState<NewsData> state) {
    final showLoader = !state.reachAtEnd && state.data.isNotEmpty;
    return SliverVisibility(
      visible: showLoader,
      sliver: const SliverMainAxisGroup(
        slivers: [
          SliverPadding(
            padding: EdgeInsetsDirectional.symmetric(vertical: Spacing.xSmall),
            sliver: SliverToBoxAdapter(child: LoadingIndicator(size: 30)),
          ),
        ],
      ),
    );
  }
}

// ===========================================================================
// Backward Compatible NewsListScreen
// ===========================================================================

class NewsListScreen extends StatelessWidget {
  const NewsListScreen({super.key, this.initialListType});

  final NewsListType? initialListType;

  @override
  Widget build(BuildContext context) {
    if (initialListType == NewsListType.created) {
      return const CompanyNewsView();
    }
    return const MyNewsView();
  }
}
