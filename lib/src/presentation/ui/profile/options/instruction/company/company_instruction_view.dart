import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/instruction/company/add_instruction/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/instruction/company/logic/company_instruction_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/instruction/company/logic/company_instruction_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/instruction/company/widget/widget.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import '../../../../../logic/user_profile/user_profile_bloc.dart';
import 'logic/company_instruction_bloc.dart';

class CompanyInstructionView extends StatelessWidget {
  const CompanyInstructionView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => CompanyInstructionBloc(
        const CompanyInstructionState(),
        instructionRepository: RepositoryProvider.of(context),
        companyRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      )..add(const GetSiteList()),
      child: const _CompanyInstructionView(),
    );
  }
}

class _CompanyInstructionView extends StatefulWidget {
  const _CompanyInstructionView();

  @override
  State<_CompanyInstructionView> createState() => _CompanyAttendanceViewState();
}

class _CompanyAttendanceViewState extends State<_CompanyInstructionView> {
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
    final list = context.select<CompanyInstructionBloc, List<InstructionResponse>>((value) => value.state.data);
    final mediaQueryPadding = context.mediaQueryPadding;
    final localizations = context.localizations;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final bloc = context.read<CompanyInstructionBloc>();
    final isSupervisor = {UserType.supervisor}.contains(userType);
    final canView = !isSupervisor || rolePermissionList.contains(RolePermissionEnum.instructionList.key);
    final loading = context.select<CompanyInstructionBloc, bool>((value) => value.state.loading);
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
                  onChanged: (value) => bloc.add(SearchInstructionList(value)),
                  onTapFilter: () async {
                    Map<String, String?>? result = await filterInstructionDialog(
                      context: context,
                      selectSite: bloc.selectSite?.name,
                      siteList: bloc.siteList?.map((element) => element.name!).toList() ?? [],
                    );
                    if (result == null) return;
                    bloc.add(OnApplyFilterEvent(selectSite: result['selectSite']));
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
                            SliverInstructionList(
                              itemCount: list.length,
                              itemBuilder: (context, index) => InstructionItemView(
                                data: list[index],
                                showDeleteButton: isSupervisor
                                    ? (rolePermissionList.contains(RolePermissionEnum.instructionDelete.key))
                                    : true,
                                showEditButton: isSupervisor
                                    ? (rolePermissionList.contains(RolePermissionEnum.instructionUpdate.key))
                                    : true,
                                onTapDelete: () {
                                  onDeleteInstruction(
                                    context,
                                    onTap: () {
                                      context.pop();
                                      context.read<CompanyInstructionBloc>().add(
                                        DeleteInstructionList(list[index].id.toString(), () {
                                          showSuccessMessage(
                                            context: context,
                                            content: localizations.instructionDeletedSuccessfully,
                                          );
                                        }),
                                      );
                                    },
                                  );
                                },
                                onTapEdit: () {
                                  context
                                      .push(
                                        '${context.currentPath}/instruction-entry',
                                        extra: AddInstructionArgs(
                                          instructionId: list[index].id,
                                          moduleType: InstructionActionType.edit.value,
                                          site: list[index].site?.id,
                                          title: list[index].title,
                                          description: list[index].description,
                                        ),
                                      )
                                      .then((value) {
                                        if (value == true && context.mounted) {
                                          context.read<CompanyInstructionBloc>().add(const RefreshPaginationList());
                                        }
                                      });
                                },
                              ),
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
      appBar: CustomAppBar(title: localizations.instruction, showLeading: false),
      body: SafeArea(top: false, child: buildBody()),
      floatingActionButton: isSupervisor && !(rolePermissionList.contains(RolePermissionEnum.instructionAdd.key))
          ? null
          : Padding(
              padding: EdgeInsets.only(bottom: context.bottomPadding),
              child: CommonFloatingButton(
                onPressed: () => context
                    .push(
                      '${context.currentPath}/instruction-entry',
                      extra: AddInstructionArgs(moduleType: InstructionActionType.add.value),
                    )
                    .then((value) {
                      if (value == true && context.mounted) {
                        context.read<CompanyInstructionBloc>().add(const RefreshPaginationList());
                      }
                    }),
              ),
            ),
    );
  }

  Widget _buildLoadingShimmerList() {
    return ListView.separated(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
      itemCount: 10,
      physics: const NeverScrollableScrollPhysics(),
      shrinkWrap: true,
      itemBuilder: (c, _) => const InstructionItemShimmer(),
      separatorBuilder: (c, _) => const Gap(Spacing.large),
    );
  }

  Widget _buildEmptyPlaceholder(AppLocalizations l10n) {
    return Center(
      child: SingleChildScrollView(
        physics: const NeverScrollableScrollPhysics(),

        child: EmptyDataView(
          icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
          title: l10n.noInstructionText,
          description: l10n.addInstructionText,
        ),
      ),
    );
  }

  Widget _buildBottomLoader(List<InstructionResponse> list) {
    return Builder(
      builder: (context) {
        final reachAtEnd = context.select<CompanyInstructionBloc, bool>((value) => value.state.reachAtEnd);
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
