import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_guard_type/widget/widget.dart';
import 'package:security_saas/src/presentation/ui/profile/options/delivery/types/logic/delivery_type_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/delivery/types/logic/delivery_type_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/delivery/types/widgets/add_delivery_type_sheet.dart';
import 'package:security_saas/src/presentation/ui/profile/options/delivery/types/widgets/delivery_type_item.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class DeliveryTypeListView extends StatelessWidget {
  const DeliveryTypeListView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => DeliveryTypeListBloc(
        const PaginationListState<DeliveryTypeModel>(),
        repository: RepositoryProvider.of<DeliveryRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: const _DeliveryTypeListBody(),
    );
  }
}

class _DeliveryTypeListBody extends StatefulWidget {
  const _DeliveryTypeListBody();

  @override
  State<_DeliveryTypeListBody> createState() => _DeliveryTypeListBodyState();
}

class _DeliveryTypeListBodyState extends State<_DeliveryTypeListBody> {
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

  Future<void> _openForm({DeliveryTypeModel? type}) async {
    await showAddDeliveryTypeSheet(context, type: type);
  }

  @override
  Widget build(BuildContext context) {
    final list = context.select<DeliveryTypeListBloc, List<DeliveryTypeModel>>((value) => value.state.data);
    final mediaQueryPadding = context.mediaQueryPadding;
    final l10n = context.localizations;
    final loading = context.select<DeliveryTypeListBloc, bool>((value) => value.state.loading);
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>(
      (value) => value.state.rolePermissionList,
    );
    final userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final bloc = context.read<DeliveryTypeListBloc>();
    final isSupervisor = userType == UserType.companyRole;
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.deliveryTypeList.key);
    final canAdd = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.deliveryTypeAdd.key);
    final canUpdate = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.deliveryTypeUpdate.key);
    final languageCode = context.read<CommonRepository>().getLanguageCode() ?? 'en';

    return Scaffold(
      appBar: CustomAppBar(title: l10n.deliveryTypes),
      body: !canView
          ? const AccessDeniedView()
          : SafeArea(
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
                Padding(
                  padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.xMedium),
                  child: BlocSelector<DeliveryTypeListBloc, PaginationListState<DeliveryTypeModel>, bool>(
                    selector: (_) => bloc.isFilterApplied,
                    builder: (context, isFilterApplied) {
                      return SearchTextField(
                        controller: _searchController,
                        hasActiveFilter: isFilterApplied,
                        onChanged: (value) => bloc.add(SearchDeliveryTypeList(value)),
                        onTapFilter: () async {
                          final result = await commonFilterStatusDialog(
                            context: context,
                            selectStatus: bloc.selectStatus?.getLocalizedValue(),
                            onClearFilter: isFilterApplied ? () => bloc.add(const ClearDeliveryTypeFilters()) : null,
                            subtitle: l10n.deliveryTypes,
                          );
                          if (result == null) return;
                          bloc.add(ChangeDeliveryTypeStatusFilter(selectStatus: result));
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
                          itemBuilder: (context, index) => const DeliveryTypeItemShimmer(),
                          separatorBuilder: (context, index) => const Gap(Spacing.large),
                        );
                      }
                      if (list.isEmpty) {
                        return EmptyDataView(
                          icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                          title: l10n.deliveryNoTypesFound,
                          description: l10n.deliveryNoTypesFoundDesc,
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
                                  return DeliveryTypeItem(
                                    data: item,
                                    languageCode: languageCode,
                                    showEditButton: canUpdate,
                                    canToggleStatus: canUpdate,
                                    onTapEdit: () => _openForm(type: item),
                                    onTapActiveInactive: () {
                                      confirmToggleDeliveryTypeStatus(
                                        context: context,
                                        l10n: l10n,
                                        isActive: item.isActiveStatus,
                                        onTap: () {
                                          context.pop();
                                          bloc.add(ToggleDeliveryTypeStatus(item.id, index));
                                        },
                                      );
                                    },
                                  );
                                },
                              ),
                            ),
                            Builder(
                              builder: (context) {
                                final reachAtEnd = context.select<DeliveryTypeListBloc, bool>(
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
        ),
      ),
      floatingActionButton: canAdd && canView ? CommonFloatingButton(onPressed: _openForm) : null,
    );
  }
}
