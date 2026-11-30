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
import 'package:security_saas/src/data/services/network/request/guard.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/company/widget/widget.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/logic/visitor_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/widgets/visitor_scan_location_sheet.dart';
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
        userRepository: RepositoryProvider.of(context),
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
    super.initState();
    _searchController = TextEditingController();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _onScanVisitor(BuildContext context) async {
    final visitorId = await context.push<String>('${context.currentPath}/visitor-qr-scan');
    if (visitorId == null || visitorId.isEmpty || !context.mounted) return;

    final visitorData = await showVisitorScanLocationSheet(context, visitorId: visitorId);
    if (visitorData == null || !context.mounted) return;

    showSuccessMessage(context: context, content: context.localizations.visitorScanSuccess);

    // Navigate to detail screen with scanned visitor data
    await context.push('${context.currentPath}/visitor-detail', extra: visitorData);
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
                child: BlocSelector<VisitorListBloc, PaginationListState<VisitorData>, bool>(
                  selector: (_) => bloc.isFilterApplied,
                  builder: (context, isFilterApplied) {
                    return SearchTextField(
                      controller: _searchController,
                      hasActiveFilter: isFilterApplied,
                      onChanged: (value) => bloc.add(SearchVisitorList(value)),
                      onTapFilter: () async {
                        FilterVisitorResult? result = await showFilterVisitorDialog(
                          context: context,
                          selectSite: bloc.selectSite,
                          selectGuard: bloc.selectGuard,
                          siteList: bloc.siteList ?? [],
                          guardList: bloc.guardList ?? [],
                          fromDate: bloc.fromDate,
                          toDate: bloc.toDate,
                          isGuard: true,
                          hasAppliedFilters: isFilterApplied,
                        );
                        if (result == null) return;
                        if (result.reset) {
                          bloc.add(const ClearVisitorFilters());
                          return;
                        }
                        bloc.add(
                          OnApplyFilterEvent(
                            selectSite: result.selectSite,
                            selectGuard: result.selectGuard,
                            fromDate: result.fromDate,
                            toDate: result.toDate,
                          ),
                        );
                      },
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
                                final item = list[index];
                                return VisitorItemView(
                                  data: item,
                                  onTapDetail: () {
                                    context.push('${context.currentPath}/visitor-detail', extra: item).then((result) {
                                      if (!context.mounted) return;
                                      if (result == true) {
                                        context.read<VisitorListBloc>().add(const RefreshPaginationList());
                                      } else if (result is String && result.startsWith('deleted:')) {
                                        final deletedId = result.split(':').last;
                                        context.read<VisitorListBloc>().add(
                                          DeleteVisitor(deletedId, () {
                                            showSuccessMessage(
                                              context: context,
                                              content: localizations.visitorDeletedSuccessfully,
                                            );
                                          }),
                                        );
                                      }
                                    });
                                  },
                                  onTapEdit: () {
                                    context
                                        .push(
                                          '${context.currentPath}/visitor-entry',
                                          extra: AddVisitorArgs(
                                            moduleType: VisitorType.edit.value,
                                            purpose: item.purpose,
                                            reason: item.reason,
                                            notes: item.notes,
                                            mobile: item.mobile,
                                            name: item.name,
                                            checkOut: item.checkOut,
                                            checkIn: item.checkIn,
                                            vehicleNo: item.vehicleNo,
                                            civilId: item.civilId,
                                            passportNumber: item.passportNumber,
                                            visitorId: item.id,
                                            email: item.email,
                                            documentImage:
                                                item.documentImageUrl != null && item.documentImageUrl!.isNotEmpty
                                                ? VisitorFileData(
                                                    fileUrl: item.documentImageUrl!,
                                                    fileType: 'image/jpeg',
                                                    fileSize: 0,
                                                  )
                                                : null,
                                            hasVehicle: item.vehicles?.isNotEmpty ?? false,
                                            existingVehicles:
                                                item.vehicles
                                                    ?.map(
                                                      (v) => ExistingVehicleArg(
                                                        id: v.id ?? '',
                                                        vehicleNo: v.vehicleNo ?? '',
                                                        vehicleImageUrl: v.vehicleImageUrl,
                                                      ),
                                                    )
                                                    .toList() ??
                                                const [],
                                            civilIdImages: item.civilIdImages,
                                            passportImages: item.passportImages,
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
                                          DeleteVisitor(item.id, () {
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
      appBar: CustomAppBar(
        title: localizations.visitorScreenTitle,
        action: [IconButton(icon: const Icon(Icons.qr_code_scanner), onPressed: () => _onScanVisitor(context))],
      ),
      body: SafeArea(top: false, child: buildBody()),
      floatingActionButton: CommonFloatingButton(
        onPressed: () async {
          final value = await context.read<VisitorListBloc>().getRunningSchedule();
          LocalStorageService pref = DependencyHelper.instance<LocalStorageService>();

          if ((pref.isGuardCheckIn ?? false) && value?.site?.id != null && context.mounted) {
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
            if(pref.isGuardCheckIn==false){
              showErrorMessage(
                context: context,
                content: localizations.youMustCheckInFirstBeforeYouCanAddA,
              );
            }else{
              showErrorMessage(
                context: context,
                content: localizations.pleaseScheduleYourAssignmentBeforeAddingAVisitor,
              );
            }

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
