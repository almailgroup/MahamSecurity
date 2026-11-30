import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/repository/announcement_repository.dart';
import 'package:security_saas/src/data/services/network/response/news_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/announcement/logic/announcement_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/settings/option/announcement/logic/announcement_list_event.dart';
import 'package:security_saas/src/presentation/ui/settings/option/announcement/logic/announcement_list_state.dart';
import 'package:security_saas/src/presentation/ui/settings/option/announcement/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

// ===========================================================================
// Company Announcement View (Create Announcement - type = 'created')
// ===========================================================================

class CompanyAnnouncementView extends StatelessWidget {
  const CompanyAnnouncementView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => AnnouncementListBloc(
        const AnnouncementListState(),
        announcementRepository: RepositoryProvider.of<AnnouncementRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
        initialType: NewsListType.created,
      )..add(const RefreshPaginationList()),
      child: const _CompanyAnnouncementView(),
    );
  }
}

class _CompanyAnnouncementView extends StatefulWidget {
  const _CompanyAnnouncementView();

  @override
  State<_CompanyAnnouncementView> createState() => _CompanyAnnouncementViewState();
}

class _CompanyAnnouncementViewState extends State<_CompanyAnnouncementView> {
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
    final list = context.select<AnnouncementListBloc, List<NewsData>>((b) => b.state.data);
    final loading = context.select<AnnouncementListBloc, bool>((b) => b.state.loading);
    final mediaQueryPadding = context.mediaQueryPadding;
    final localizations = context.localizations;
    final bloc = context.read<AnnouncementListBloc>();
    final userType = UserType.fromValue(context.select<UserProfileBloc, int?>((value) => value.state.data?.userType));
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final isCompanyRole = userType == UserType.companyRole;
    final canView = !isCompanyRole || rolePermissionList.contains(RolePermissionEnum.announcementCreateList.key);
    final canAdd = canView && (!isCompanyRole || rolePermissionList.contains(RolePermissionEnum.addAnnouncement.key));
    final canEdit = !isCompanyRole || rolePermissionList.contains(RolePermissionEnum.editAnnouncement.key);
    final canDelete = !isCompanyRole || rolePermissionList.contains(RolePermissionEnum.deleteAnnouncement.key);
    final canUpdateStatus =
        canView && (!isCompanyRole || rolePermissionList.contains(RolePermissionEnum.announcementStatus.key));

    if (!canView) {
      return Scaffold(
        appBar: CustomAppBar(title: localizations.createAnnouncement),
        body: const AccessDeniedView(),
      );
    }

    return Scaffold(
      appBar: CustomAppBar(title: localizations.createAnnouncement),
      floatingActionButton: canAdd
          ? CommonFloatingButton(
              onPressed: () => context.push('${context.currentPath}/add-announcement').then((value) {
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
                  child: BlocSelector<AnnouncementListBloc, PaginationListState<NewsData>, bool>(
                    selector: (_) => bloc.isFilterApplied,
                    builder: (context, isFilterApplied) {
                      return SearchTextField(
                        controller: _searchController,
                        hasActiveFilter: isFilterApplied,
                        onChanged: (value) => bloc.add(SearchAnnouncementList(value)),
                        onTapFilter: () async {
                          final result = await showAnnouncementFilterDialog(
                            context: context,
                            selectedTargetType: bloc.targetTypeFilter,
                            selectedStatus: bloc.statusFilter,
                            onClearFilter: isFilterApplied ? () => bloc.add(const ClearAnnouncementFilters()) : null,
                          );

                          if (result != null) {
                            bloc.add(
                              FilterAnnouncementEvent(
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
                                    isAnnouncement: true,
                                    onTapToggleStatus: () => onToggleAnnouncementStatus(
                                      context,
                                      isActive: item.status == ActiveStatus.active.value || item.status == 1,
                                      onTap: () {
                                        context.pop();
                                        bloc.add(
                                          ChangeAnnouncementStatus(item.id ?? '', index, () {
                                            showSuccessMessage(
                                              context: context,
                                              content: localizations.statusChanged,
                                            );
                                          }),
                                        );
                                      },
                                    ),
                                    onTapEdit: () => context
                                        .push('${context.currentPath}/add-announcement', extra: item)
                                        .then((value) {
                                          if (value == true && context.mounted) {
                                            bloc.add(const RefreshPaginationList());
                                          }
                                        }),
                                    onTapDelete: () => showDeleteAnnouncementDialog(
                                      context,
                                      onConfirm: () {
                                        context.pop();
                                        bloc.add(
                                          DeleteAnnouncementList(item.id ?? '', () {
                                            showSuccessMessage(
                                              context: context,
                                              content: localizations.announcementDeletedSuccessfully,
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
          title: l10n.noAnnouncementsFound,
          description: l10n.addAnnouncementText,
        ),
      ),
    );
  }

  Widget _buildBottomLoader(List<NewsData> list) {
    return Builder(
      builder: (context) {
        final reachAtEnd = context.select<AnnouncementListBloc, bool>((b) => b.state.reachAtEnd);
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
// My Announcement View (Assigned Announcement - type = 'assigned')
// ===========================================================================

class MyAnnouncementView extends StatelessWidget {
  const MyAnnouncementView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => AnnouncementListBloc(
        const AnnouncementListState(),
        announcementRepository: RepositoryProvider.of<AnnouncementRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
        initialType: NewsListType.assigned,
      )..add(const RefreshPaginationList()),
      child: const _MyAnnouncementView(),
    );
  }
}

class _MyAnnouncementView extends StatefulWidget {
  const _MyAnnouncementView();

  @override
  State<_MyAnnouncementView> createState() => _MyAnnouncementViewState();
}

class _MyAnnouncementViewState extends State<_MyAnnouncementView> {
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
    final bloc = context.read<AnnouncementListBloc>();

    return Scaffold(
      appBar: CustomAppBar(title: l10n.myAnnouncements),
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
                  child: SearchTextField(
                    controller: _searchController,
                    onChanged: (q) => bloc.add(SearchAnnouncementList(q)),
                  ),
                ),

                // ── Body (Shimmer / Empty / Assigned List) ──────────────────
                Expanded(
                  child: BlocBuilder<AnnouncementListBloc, PaginationListState<NewsData>>(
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
                                  isAnnouncement: true,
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
          title: l10n.noAnnouncementsFound,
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
// Backward Compatible AnnouncementListScreen
// ===========================================================================

class AnnouncementListScreen extends StatelessWidget {
  const AnnouncementListScreen({super.key, this.initialListType});

  final NewsListType? initialListType;

  @override
  Widget build(BuildContext context) {
    if (initialListType == NewsListType.created) {
      return const CompanyAnnouncementView();
    }
    return const MyAnnouncementView();
  }
}
