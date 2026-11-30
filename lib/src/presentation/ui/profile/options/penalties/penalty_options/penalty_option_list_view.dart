import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/penalty_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/localization/localization_bloc.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_guard_type/widget/widget.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/penalty_options/logic/penalty_option_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/penalty_options/logic/penalty_option_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/penalty_options/widgets/penalty_option_item.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class PenaltyOptionListView extends StatelessWidget {
  const PenaltyOptionListView({super.key});

  @override
  Widget build(BuildContext context) {
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final canView =
        userType != UserType.companyRole || rolePermissionList.contains(RolePermissionEnum.penaltyOptionList.key);
    if (!canView) {
      return Scaffold(
        appBar: CustomAppBar(title: context.localizations.penaltyOptions),
        body: const AccessDeniedView(),
      );
    }

    return BlocProvider(
      create: (context) => PenaltyOptionListBloc(
        const PaginationListState<PenaltyOptionModel>(),
        repository: RepositoryProvider.of<PenaltyRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: const _PenaltyOptionListBody(),
    );
  }
}

class _PenaltyOptionListBody extends StatefulWidget {
  const _PenaltyOptionListBody();

  @override
  State<_PenaltyOptionListBody> createState() => _PenaltyOptionListBodyState();
}

class _PenaltyOptionListBodyState extends State<_PenaltyOptionListBody> {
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

  Future<void> _openForm({PenaltyOptionModel? option, bool readOnly = false}) async {
    final refreshed = await context.push<bool>(
      '${context.currentPath}/add',
      extra: {'option': option, 'readOnly': readOnly},
    );
    if (refreshed == true && mounted) {
      context.read<PenaltyOptionListBloc>().add(const RefreshPaginationList());
    }
  }

  void _onAddPressed() => _openForm();

  @override
  Widget build(BuildContext context) {
    final list = context.select<PenaltyOptionListBloc, List<PenaltyOptionModel>>((value) => value.state.data);
    final mediaQueryPadding = context.mediaQueryPadding;
    final l10n = context.localizations;
    final loading = context.select<PenaltyOptionListBloc, bool>((value) => value.state.loading);
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>(
      (value) => value.state.rolePermissionList,
    );
    final languageCode = context.select<LocalizationBloc, String>(
      (value) => value.state.selectedLanguage.languageCode,
    );
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final bloc = context.read<PenaltyOptionListBloc>();
    final isSupervisor = userType == UserType.companyRole;
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.penaltyOptionList.key);
    final canAdd = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.penaltyOptionAdd.key);
    final canUpdate = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.penaltyOptionUpdate.key);

    Widget buildBody() {
      if (!canView) return const AccessDeniedView();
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
                child: BlocSelector<PenaltyOptionListBloc, PaginationListState<PenaltyOptionModel>, bool>(
                  selector: (_) => bloc.isFilterApplied,
                  builder: (context, isFilterApplied) {
                    return SearchTextField(
                      controller: _searchController,
                      hasActiveFilter: isFilterApplied,
                      onChanged: (value) => bloc.add(SearchPenaltyOptionList(value)),
                      onTapFilter: () async {
                        final result = await commonFilterStatusDialog(
                          context: context,
                          selectStatus: bloc.selectStatus?.getLocalizedValue(),
                          onClearFilter: isFilterApplied ? () => bloc.add(const ClearPenaltyOptionFilters()) : null,
                          subtitle: l10n.penaltyOptions,
                        );
                        if (result == null) return;
                        bloc.add(ChangePenaltyOptionStatusFilter(selectStatus: result));
                      },
                    );
                  },
                ),
              ),
              Expanded(
                child: Builder(
                  builder: (_) {
                    if (loading && list.isEmpty) {
                      return ListView.separated(
                        padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                        itemCount: 8,
                        physics: const NeverScrollableScrollPhysics(),
                        itemBuilder: (context, index) => const PenaltyOptionItemShimmer(),
                        separatorBuilder: (context, index) => const Gap(Spacing.large),
                      );
                    }
                    if (list.isEmpty) {
                      return EmptyDataView(
                        icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                        title: l10n.noPenaltyOptionsFound,
                        description: l10n.noPenaltyOptionsFoundDesc,
                      );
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
                              separatorBuilder: (context, index) => const Gap(Spacing.large),
                              itemBuilder: (context, index) {
                                final item = list[index];
                                return PenaltyOptionItem(
                                  data: item,
                                  languageCode: languageCode,
                                  showEditButton: canUpdate,
                                  showStatusButton: canUpdate,
                                  onTapView: () => _openForm(option: item, readOnly: true),
                                  onTapEdit: () => _openForm(option: item, readOnly: item.isLocked),
                                  onTapActiveInactive: () {
                                    confirmTogglePenaltyOptionStatus(
                                      context: context,
                                      l10n: l10n,
                                      isActive: item.isActiveStatus,
                                      onTap: () {
                                        context.pop();
                                        bloc.add(TogglePenaltyOptionStatus(item.id, index));
                                      },
                                    );
                                  },
                                );
                              },
                            ),
                          ),
                          Builder(
                            builder: (context) {
                              final reachAtEnd = context.select<PenaltyOptionListBloc, bool>(
                                (value) => value.state.reachAtEnd,
                              );
                              final showLoaderMore = !reachAtEnd && list.isNotEmpty;
                              return SliverVisibility(
                                visible: showLoaderMore,
                                sliver: const SliverPadding(
                                  padding: EdgeInsetsDirectional.symmetric(vertical: Spacing.xSmall),
                                  sliver: SliverToBoxAdapter(child: LoadingIndicator(size: 30)),
                                ),
                              );
                            },
                          ),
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
      );
    }

    return Scaffold(
      appBar: CustomAppBar(title: l10n.penaltyOptions),
      body: SafeArea(top: false, child: buildBody()),
      floatingActionButton: canAdd && canView
          ? CommonFloatingButton(onPressed: _onAddPressed)
          : null,
    );
  }
}
