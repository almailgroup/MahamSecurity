import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_guard_type/logic/create_guard_type_event.dart';
import 'package:security_saas/src/utils/log.dart';

import '../../../../../../core/base/loading_handler.dart';
import '../../../../../../core/core.dart';
import '../../../../../../data/data.dart';
import '../../../../../../data/repository/company_repository.dart';
import '../../../../../../utils/enum.dart';

base class CreateGuardTypeBloc extends PaginationListBloc<GuardType> {
  CreateGuardTypeBloc(super.initialState, {required this.companyRepository, required this.loadingHandler}) {
    on<DeleteGuardTypeList>(_deleteGuardList);
    on<ActiveDeActiveGuardTypeList>(_activeInactiveGuardType);
    on<AddGuardType>(_addGuardType);
    on<UpdateGuardType>(_updateGuardType);
  }

  final CompanyRepository companyRepository;
  final LoadingHandler loadingHandler;

  /// fetch guard type list
  @override
  Future<List<GuardType>> fetchListData(int page) => companyRepository.getGuardType(limit: pageSize, page: page);

  /// delete guard type from list
  Future<void> _deleteGuardList(DeleteGuardTypeList event, Emitter<PaginationListState<GuardType>> emit) async {
    try {
      await processRequest(
        () => companyRepository.deleteGuardType(id: event.id),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      deleteData(emit, event.id);
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  /// delete locally from list
  void deleteData(Emitter<PaginationListState> emit, String id) {
    final List<GuardType> list = List.from(state.data);
    list.removeWhere((element) => element.id == id);
    emit(state.copyWith(data: list));
  }

  /// find the active guard type
  Future<void> _activeInactiveGuardType(
    ActiveDeActiveGuardTypeList event,
    Emitter<PaginationListState<GuardType>> emit,
  ) async {
    try {
      await processRequest(
        () {
          return companyRepository.activeInactiveGuardType(id: event.id);
        },
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      activeDeActiveSite(emit, event.id, event.index);
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
    }
  }

  /// locally handle status
  void activeDeActiveSite(Emitter<PaginationListState> emit, String id, int index) {
    final List<GuardType> list = List.from(state.data);
    list[index] = list[index].copyWith(
      isActive:
          list[index].isActive == ActiveStatus.active.value ? ActiveStatus.inactive.value : ActiveStatus.active.value,
    );
    emit(state.copyWith(data: list));
  }

  /// add guard type event
  void _addGuardType(AddGuardType event, Emitter<PaginationListState<GuardType>> emit) {
    final List<GuardType> updatedList = List.from(state.data)..add(event.guardType);
    emit(state.copyWith(data: updatedList));
  }

  /// create new guard type
  Future<bool> onCreateGuardType({required String guardType, required BuildContext context}) async {
    try {
      final result = await processRequest(
        () => companyRepository.createGuardType(guardType: guardType),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );
      Log.error('onCreateGuardType ---> $result');
      if ((result ?? false) && context.mounted) {
        final newGuardType = GuardType(id: '', title: guardType, isActive: 1);
        add(AddGuardType(guardType: newGuardType, loadingStatus: const ProgressStatusSuccess(true)));
        return true;
      }
      return false;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return false;
    }
  }

  /// create or update guard type dialog
  Future<bool> createOrUpdateGuardTypeDialog({
    required BuildContext context,
    GuardType? existingType,
    int? index,
  }) async {
    final typeTextController = TextEditingController(text: existingType?.title ?? '');

    final result = await showDialog<bool>(
      context: context,
      builder: (context) {
        final isEdit = existingType != null;

        return CommonAlertDialog(
          title: isEdit ? AppLocalizations.of(context).updateGuardType : AppLocalizations.of(context).createGuardType,
          customContent: Column(
            spacing: Spacing.small,
            mainAxisSize: MainAxisSize.min,
            children: [
              const Gap(Spacing.small),
              const Align(alignment: Alignment.centerLeft, child: Text('Guard Type')),
              CommonTextField(
                controller: typeTextController,
                hintText: AppLocalizations.of(context).enterGuardType,
                inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[a-zA-Z\s]'))],
              ),
            ],
          ),
          positiveButtonColor: Theme.of(context).primaryColor,
          positiveButton: ModalButton(
            label: isEdit ? 'Update' : 'Create',
            onPressed: () async {
              if (typeTextController.text.isEmpty) {
                showErrorMessage(context: context, content: 'Add Guard Type');
                return;
              }
              final name = typeTextController.text.trim();
              bool isSuccess = false;

              if (isEdit) {
                isSuccess = await onUpdateGuardType(
                  context: context,
                  updatedType: existingType.copyWith(title: name),
                  index: index!,
                );
              } else {
                isSuccess = await onCreateGuardType(guardType: name, context: context);
              }

              if (context.mounted) {
                Navigator.of(context).pop(isSuccess);
              }
            },
          ),
          hasCloseButton: true,
          positiveButtonTextStyle: const TextStyle(color: Colors.white),
        );
      },
    );

    return result ?? false;
  }

  /// update guard data api
  Future<bool> onUpdateGuardType({
    required BuildContext context,
    required GuardType updatedType,
    required int index,
  }) async {
    try {
      final result = await processRequest(
        () => companyRepository.updateGuardType(
          guardType: GuardType(id: updatedType.id, title: updatedType.title, isActive: updatedType.isActive),
        ),
        loadingHandler: loadingHandler.handleLoading,
        throwOnError: true,
      );

      if (result != null && context.mounted) {
        final updatedList = List<GuardType>.from(state.data);
        updatedList[index] = updatedType;
        add(UpdateGuardType(guardTypeList: updatedList));
        return true;
      }
      return false;
    } catch (error, stackTrace) {
      handleError(error, stackTrace);
      return false;
    }
  }

  /// calling update event
  void _updateGuardType(UpdateGuardType event, Emitter<PaginationListState<GuardType>> emit) {
    emit(state.copyWith(data: event.guardTypeList));
  }
}
