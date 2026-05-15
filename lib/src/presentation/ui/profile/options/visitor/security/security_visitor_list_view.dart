import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/visitor_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/company/widget/widget.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/logic/visitor_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/visitor_log_view.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import '../logic/visitor_list_bloc.dart';
import '../logic/visitor_list_event.dart';

class SecurityVisitorListView extends StatelessWidget {
  const SecurityVisitorListView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => VisitorListBloc(
        const VisitorListState(),
        companyRepository: RepositoryProvider.of(context),
        guardRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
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
    final localizations = context.localizations;
    final bloc = context.read<VisitorListBloc>();
    final loading = context.select<VisitorListBloc, bool>((value) => value.state.loading);
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    Widget buildBody() {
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
                      isGuard: true,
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
                    if (loading && list.isEmpty) {
                      return _buildLoadingShimmerList();
                    } else if (list.isEmpty) {
                      return _buildEmptyPlaceholder(localizations);
                    } else {
                      return Scrollbar(
                        child: CustomScrollView(
                          slivers: [
                            const SliverGap(Spacing.large),
                            VisitorSiteList(
                              itemCount: list.length,
                              itemBuilder: (context, index) {
                                return VisitorItemView(
                                  data: list[index],
                                  onTapEdit: () {
                                    context
                                        .push(
                                          '${context.currentPath}/visitor-entry',
                                          extra: AddVisitorArgs(
                                            moduleType: VisitorType.edit.value,
                                            purpose: list[index].purpose,
                                            notes: list[index].notes,
                                            mobile: list[index].mobile,
                                            name: list[index].name,
                                            checkOut: list[index].checkOut,
                                            checkIn: list[index].checkIn,
                                            vehicleNo: list[index].vehicleNo,
                                            civilId: list[index].civilId,
                                            passportNumber: list[index].passportNumber,
                                            visitorId: list[index].id,
                                          ),
                                        )
                                        .then((value) {
                                          if (value == true && context.mounted) {
                                            return context.read<VisitorListBloc>().add(const RefreshPaginationList());
                                          }
                                        });
                                  },
                                  onTapDelete: () {
                                    onDeleteSite(
                                      context,
                                      onTap: () {
                                        context.pop();
                                        context.read<VisitorListBloc>().add(
                                          DeleteVisitor(list[index].id, () {
                                            showSuccessMessage(
                                              context: context,
                                              content: localizations.visitorDeletedSuccessfully,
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
      appBar: CustomAppBar(title: localizations.visitorScreenTitle),
      body: SafeArea(top: false, child: buildBody()),
      floatingActionButton: CommonFloatingButton(
        onPressed: () async {
          final value = await context.read<VisitorListBloc>().getRunningSchedule();
          if (value?.site?.id != null && context.mounted) {
            context
                .push(
                  '${context.currentPath}/visitor-entry',
                  extra: AddVisitorArgs(
                    moduleType: VisitorType.add.value,
                    visitorId: value?.site?.id,
                    checkIn: getTimezoneCurrentDate(timezone),
                    checkOut: getTimezoneCurrentDate(timezone),
                  ),
                )
                .then((value) {
                  if (value == true && context.mounted) {
                    return context.read<VisitorListBloc>().add(const RefreshPaginationList());
                  }
                });
          } else if (context.mounted) {
            showErrorMessage(
              context: context,
              content: AppLocalizations.of(context).pleaseScheduleYourAssignmentBeforeAddingAVisitor,
            );
          }
        },
      ),
    );
  }

  Widget _buildLoadingShimmerList() {
    return ListView.separated(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
      itemCount: 10,
      physics: const NeverScrollableScrollPhysics(),
      shrinkWrap: true,
      itemBuilder: (c, _) => const VisitorItemShimmer(),
      separatorBuilder: (c, _) => const Gap(Spacing.large),
    );
  }

  Widget _buildEmptyPlaceholder(AppLocalizations l10n) {
    return EmptyDataView(
      icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
      title: l10n.noVisitorFound,
      description: l10n.addVisitorUsingBottomRightButton,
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
