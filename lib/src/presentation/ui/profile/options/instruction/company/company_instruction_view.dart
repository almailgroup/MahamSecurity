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
      create:
          (context) => CompanyInstructionBloc(
            const CompanyInstructionState(),
            instructionRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
          ),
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
  @override
  Widget build(BuildContext context) {
    final list = context.select<CompanyInstructionBloc, List<InstructionResponse>>((value) => value.state.data);
    final mediaQueryPadding = context.mediaQueryPadding;
    final localizations = context.localizations;
    final state = context.read<CompanyInstructionBloc>().state;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    return Scaffold(
      appBar: CustomAppBar(title: localizations.instruction, showLeading: false),
      body:
          {UserType.supervisor}.contains(userType) &&
                  !(rolePermissionList.contains(RolePermissionEnum.instructionList.key))
              ? const SizedBox.shrink()
              : (list.isEmpty || state.loading)
              ? SafeArea(
                child: EmptyStateView<CompanyInstructionBloc>(
                  loadingWidget: ListView.builder(
                    itemCount: 20,
                    physics: const NeverScrollableScrollPhysics(),
                    shrinkWrap: true,
                    itemBuilder: (_, __) => const InstructionItemShimmer(),
                  ),
                  onRetry: () => context.read<CompanyInstructionBloc>().add(const FetchPaginationList()),
                  placeholder: SafeArea(
                    minimum: const EdgeInsets.all(Spacing.xLarge),
                    child: EmptyDataView(
                      icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                      title: localizations.noInstructionText,
                      description: localizations.addInstructionText,
                    ),
                  ),
                ),
              )
              : SafeArea(
                top: false,
                child: Scrollbar(
                  child: RefreshIndicator(
                    displacement: mediaQueryPadding.top + Spacing.small,
                    onRefresh: () {
                      context.read<CompanyInstructionBloc>().add(const RefreshPaginationList());
                      return Future.value();
                    },
                    child: LoadMoreListener(
                      onScrollToEnd: () => context.read<CompanyInstructionBloc>().add(const LoadMorePaginationList()),
                      child: Builder(
                        builder: (context) {
                          return CustomScrollView(
                            slivers: [
                              const SliverGap(Spacing.large),
                              SliverInstructionList(
                                itemCount: list.length,
                                itemBuilder:
                                    (context, index) => InstructionItemView(
                                      data: list[index],
                                      showDeleteButton:
                                          {UserType.supervisor}.contains(userType)
                                              ? (rolePermissionList.contains(RolePermissionEnum.instructionDelete.key))
                                              : true,
                                      showEditButton:
                                          {UserType.supervisor}.contains(userType)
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
                                                context.read<CompanyInstructionBloc>().add(
                                                  const RefreshPaginationList(),
                                                );
                                              }
                                            });
                                      },
                                    ),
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
      floatingActionButton:
          {UserType.supervisor}.contains(userType) &&
                  !(rolePermissionList.contains(RolePermissionEnum.instructionAdd.key))
              ? null
              : Padding(
                padding: EdgeInsets.only(bottom: context.bottomPadding),
                child: CommonFloatingButton(
                  onPressed:
                      () => context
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
}
