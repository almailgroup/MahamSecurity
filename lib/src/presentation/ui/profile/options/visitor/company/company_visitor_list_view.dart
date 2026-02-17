import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/visitor_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/company/widget/widget.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/logic/visitor_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/logic/visitor_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/logic/visitor_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import '../../../../../logic/user_profile/user_profile_bloc.dart';

class CompanyVisitorListView extends StatelessWidget {
  const CompanyVisitorListView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) =>
          VisitorListBloc(
              const VisitorListState(),
              companyRepository: RepositoryProvider.of(context),
              guardRepository: RepositoryProvider.of(context),
              loadingHandler: LoadingDialogHandler(context: context),
            )
            ..add(const GetSiteList())
            ..add(const GetGuardList()),
      child: const _SecurityVisitorListView(),
    );
  }
}

class _SecurityVisitorListView extends StatefulWidget {
  const _SecurityVisitorListView();

  @override
  State<_SecurityVisitorListView> createState() => _SecurityVisitorListViewState();
}

class _SecurityVisitorListViewState extends State<_SecurityVisitorListView> {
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
    final list = context.select<VisitorListBloc, List<VisitorData>>((value) => value.state.data);
    final mediaQueryPadding = context.mediaQueryPadding;
    final l10n = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final isSupervisor = {UserType.supervisor}.contains(userType);
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.visitorList.key);
    final bloc = context.read<VisitorListBloc>();
    final loading = context.select<VisitorListBloc, bool>((value) => value.state.loading);
    Widget buildBody() {
      if (!canView) {
        return const SizedBox.shrink();
      }
      return RefreshIndicator(
        displacement: mediaQueryPadding.top + Spacing.small,
        onRefresh: () {
          bloc.add(const RefreshPaginationList());
          return Future.value();
        },
        child: LoadMoreListener(
          onScrollToEnd: () => bloc.add(const LoadMorePaginationList()),
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.xMedium),
                child: SearchTextField(
                  controller: _searchController,
                  onChanged: (value) => bloc.add(SearchVisitorList(value)),
                  onTapFilter: () async {
                    Map<String, String?>? result = await filterVisitorDialog(
                      context: context,
                      selectSite: bloc.selectSite?.name,
                      selectGuard: bloc.selectGuard?.name,
                      siteList: bloc.siteList?.map((element) => element.name!).toList() ?? [],
                      guardList: bloc.guardList?.map((element) => element.name!).toList() ?? [],
                      fromDateController: TextEditingController(text: bloc.fromDate),
                      toDateController: TextEditingController(text: bloc.toDate),
                      isGuard: false,
                    );
                    if (result == null) return;
                    bloc.add(
                      OnApplyFilterEvent(
                        selectSite: result['selectSite'],
                        selectGuard: result['selectGuard'],
                        fromDate: result['fromDate'],
                        toDate: result['toDate'],
                      ),
                    );
                  },
                ),
              ),
              Expanded(
                child: Builder(
                  builder: (_) {
                    if (loading) {
                      return _buildLoadingShimmerList();
                    } else if (list.isEmpty) {
                      return _buildEmptyPlaceholder(l10n);
                    } else {
                      return Scrollbar(
                        child: CustomScrollView(
                          slivers: [
                            VisitorSiteList(
                              itemCount: list.length,
                              itemBuilder: (context, index) {
                                return CompanyVisitorItemView(
                                  data: list[index],
                                  showDeleteButton: isSupervisor
                                      ? (rolePermissionList.contains(RolePermissionEnum.visitorDelete.key))
                                      : true,
                                  onTapDelete: () {
                                    onDeleteSite(
                                      context,
                                      onTap: () {
                                        context.pop();
                                        context.read<VisitorListBloc>().add(
                                          DeleteVisitor(list[index].id, () {
                                            showSuccessMessage(
                                              context: context,
                                              content: context.localizations.visitorDeletedSuccessfully,
                                            );
                                          }),
                                        );
                                      },
                                    );
                                  },
                                );
                              },
                            ),
                            _buildBottomLoader(list),
                            SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                          ],
                        ),
                      );
                    }
                  },
                ),
              ),
            ],
          ),
        ),
      );
    }

    return Scaffold(
      appBar: CustomAppBar(
        title: l10n.visitorScreenTitle,
        action: [
          BlocBuilder<VisitorListBloc, PaginationListState<VisitorData>>(
            builder: (context, state) {
              final bloc = context.read<VisitorListBloc>();
              if (!bloc.isFilterApplied) {
                return const SizedBox.shrink();
              }
              return TextButton(
                onPressed: () {
                  context.read<VisitorListBloc>().add(const ClearVisitorFilters());
                },
                child: Text(
                  context.localizations.clearFilters,
                  style: context.textTheme.labelLarge?.copyWith(color: context.colorScheme.primary),
                ),
              );
            },
          ),
        ],
      ),
      body: SafeArea(top: false, child: buildBody()),
    );
  }

  Widget _buildLoadingShimmerList() {
    return ListView.separated(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
      itemCount: 10,
      physics: const NeverScrollableScrollPhysics(),
      shrinkWrap: true,
      itemBuilder: (c, _) => const CompanyVisitorItemShimmer(),
      separatorBuilder: (c, _) => const Gap(Spacing.large),
    );
  }

  Widget _buildEmptyPlaceholder(AppLocalizations l10n) {
    return EmptyDataView(
      icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
      title: l10n.noVisitorFound,
      description: l10n.showVisitorListDesc,
    );
  }

  Widget _buildBottomLoader(List<VisitorData> list) {
    return Builder(
      builder: (context) {
        final reachAtEnd = context.select<VisitorListBloc, bool>((value) => value.state.reachAtEnd);
        final showLoaderMore = !reachAtEnd && list.isNotEmpty;
        return SliverVisibility(
          visible: showLoaderMore,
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
