import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/guard_shift_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/shift/logic/shift_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/shift/logic/shift_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/shift/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/visitor/security/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import 'logic/shift_state.dart';

class ShiftModel {
  final String time;
  final String address;

  const ShiftModel({required this.time, required this.address});
}

class ShiftArgument {
  final bool isShowLeading;

  const ShiftArgument({this.isShowLeading = false});
}

class ShiftScreen extends StatelessWidget {
  const ShiftScreen({super.key, required this.args});

  final ShiftArgument args;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) {
        final userType = RepositoryProvider.of<UserRepository>(context).getCurrentUser()?.userType;
        return ShiftBloc(
          const ShiftState(),
          guardRepository: RepositoryProvider.of(context),
          companyRepository: RepositoryProvider.of(context),
          loadingHandler: LoadingDialogHandler(context: context),
          assigneeUserType: userType == UserType.siteSupervisor.value ? UserType.siteSupervisor.value : null,
        );
      },
      child: _ShiftScreen(isShowLeading: args.isShowLeading),
    );
  }
}

class _ShiftScreen extends StatefulWidget {
  const _ShiftScreen({required this.isShowLeading});

  final bool isShowLeading;

  @override
  State<_ShiftScreen> createState() => _ShiftScreenState();
}

class _ShiftScreenState extends State<_ShiftScreen> {
  late final TextEditingController _searchController;
  late DateTime joinDate;
  final userData = DependencyHelper.instance<LocalStorageService>().userData;

  @override
  void initState() {
    _searchController = TextEditingController();
    final commonRepo = RepositoryProvider.of<CommonRepository>(context);
    final timezone = commonRepo.getCompanyTimeZone();
    final rawDate = userData?.createdAt?.convertUtcToZone(timezone, 'yyyy-MM-dd');
    joinDate = DateTime.tryParse(rawDate ?? '') ?? getTimezoneCurrentDate(timezone);
    super.initState();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final list = context.select<ShiftBloc, List<GuardShiftData>>((value) => value.state.data);
    final mediaQueryPadding = context.mediaQueryPadding;
    final l10n = context.localizations;
    final bloc = context.read<ShiftBloc>();
    final loading = context.select<ShiftBloc, bool>((value) => value.state.loading);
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
                child: BlocSelector<ShiftBloc, PaginationListState<GuardShiftData>, bool>(
                  selector: (_) => bloc.isFilterApplied,
                  builder: (context, isFilterApplied) {
                    return SearchTextField(
                      controller: _searchController,
                      hasActiveFilter: isFilterApplied,
                      onChanged: (value) => bloc.add(SearchShiftList(value)),
                      onTapFilter: () async {
                        final result = await filterShiftDialog(
                          context: context,
                          selectSite: bloc.selectSite?.name,
                          siteList: bloc.siteList?.map((element) => element.name!).toList() ?? [],
                          fromDateController: TextEditingController(text: CommonDateFilterField.toDisplayDate(bloc.fromDate)),
                          toDateController: TextEditingController(text: CommonDateFilterField.toDisplayDate(bloc.toDate)),
                          joinDate: joinDate,
                          onClearFilter: isFilterApplied
                              ? () => bloc.add(const ClearShiftFilters())
                              : null,
                        );
                        if (result == null) return;
                        bloc.add(OnApplyFilterEvent(fromDate: result['fromDate'], toDate: result['toDate']));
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
                      return _buildEmptyPlaceholder(l10n);
                    } else {
                      return Scrollbar(
                        child: CustomScrollView(
                          slivers: [
                            VisitorSiteList(
                              itemCount: list.length,
                              itemBuilder: (context, index) {
                                return GuardShiftItemView(
                                  data: list[index],
                                  onTapViewInfo: () =>
                                      context.push('${context.currentPath}/shift-details', extra: list[index]),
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
      appBar: CustomAppBar(title: l10n.shift, showLeading: widget.isShowLeading),
      body: SafeArea(top: false, child: buildBody()),
    );
  }

  Widget _buildLoadingShimmerList() {
    return ListView.separated(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
      itemCount: 10,
      physics: const NeverScrollableScrollPhysics(),
      shrinkWrap: true,
      itemBuilder: (c, _) => const GuardShiftItemShimmer(),
      separatorBuilder: (c, _) => const Gap(Spacing.large),
    );
  }

  Widget _buildEmptyPlaceholder(AppLocalizations l10n) {
    return EmptyDataView(
      icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
      title: l10n.noShiftListFound,
    );
  }

  Widget _buildBottomLoader(List<GuardShiftData> list) {
    return Builder(
      builder: (context) {
        final reachAtEnd = context.select<ShiftBloc, bool>((value) => value.state.reachAtEnd);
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
