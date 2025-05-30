import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:intl/intl.dart';
import 'package:security_saas/src/core/base/base_bloc.dart';
import 'package:security_saas/src/core/base/loading_handler.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/repository/shifting_repository.dart';
import 'package:security_saas/src/presentation/presentation.dart';

import 'create_shifting_event.dart';
import 'create_shifting_state.dart';

base class CreateShiftingBloc extends BaseBloc<CreateShiftingEvent, CreateShiftingState> {
  CreateShiftingBloc({
    required this.args,
    required ShiftingRepository shiftingRepository,
    required CompanyRepository companyRepository,
    required LoadingHandler loadingHandler,
  }) : _shiftingRepository = shiftingRepository,
       _companyRepository = companyRepository,
       _loadingHandler = loadingHandler,
       super(
         CreateShiftingState(
           selectShiftingType: args?.selectShiftingType,
           fromTime:
               (args?.fromTime.isNullOrEmpty ?? true)
                   ? null
                   : args?.fromTime?.convertToHHmmFormat(
                     inputFormat: DateFormat('HH:mm'),
                     outputFormat: DateFormat('h:mm a'),
                   ),
           toTime:
               (args?.toTime.isNullOrEmpty ?? true)
                   ? null
                   : args?.toTime?.convertToHHmmFormat(
                     inputFormat: DateFormat('HH:mm'),
                     outputFormat: DateFormat('h:mm a'),
                   ),
           createShiftingType:
               CreateShiftingType.values.firstWhereOrNull(
                 (element) => element.name.contains(args?.createShiftingType ?? ''),
               ) ??
               CreateShiftingType.create,
           shiftingId: args?.shiftingId,
         ),
       ) {
    on<SetCreateShiftingList>(_createShiftingList);
    on<ChangeDropdownValue>(_onChangeDropdownValue);
    on<ChangeTime>(_onChangeTime);
    on<GetSitesList>(_getSitesList);
    on<CreateShift>(_createShift);
  }

  final CreateShiftingArgs? args;
  final ShiftingRepository _shiftingRepository;
  final CompanyRepository _companyRepository;
  final LoadingHandler _loadingHandler;

  Future<void> _getSitesList(GetSitesList event, Emitter<CreateShiftingState> emit) async {
    final result = await processRequest(() => _companyRepository.getSiteList(limit: 0, page: 0));
    if (result != null) {
      final selectSite = result.firstWhereOrNull((e) => e.id == event.siteId);
      emit(state.copyWith(sitesList: result, selectSite: selectSite));
    }
  }

  void _createShiftingList(SetCreateShiftingList event, Emitter<CreateShiftingState> emit) {
    final shiftingTypeList = ShiftingTypeEnum.values.map((e) => e.title).toList();
    final selectShiftingType = shiftingTypeList.firstWhereOrNull((e) => e.toLowerCase() == event.shiftName);
    emit(state.copyWith(shiftingTypeList: shiftingTypeList, selectShiftingType: selectShiftingType));
  }

  void _onChangeDropdownValue(ChangeDropdownValue event, Emitter<CreateShiftingState> emit) {
    if (event.shiftingDropdownType == ShiftingDropdownType.site) {
      emit(state.copyWith(selectSite: event.type as SiteData));
    } else {
      emit(state.copyWith(selectShiftingType: event.type as String));
    }
  }

  void _onChangeTime(ChangeTime event, Emitter<CreateShiftingState> emit) {
    if (event.type == TimeType.to) {
      emit(state.copyWith(toTime: event.value));
    } else {
      emit(state.copyWith(fromTime: event.value));
    }
  }

  Future<void> _createShift(CreateShift event, Emitter<CreateShiftingState> emit) async {
    emit(state.copyWith(status: const ProgressStatus.processing()));

    final request = ShiftingRequest(
      shiftingId: event.type == CreateShiftingType.edit ? state.shiftingId : null,
      siteId: state.selectSite?.id,
      shiftName: state.selectShiftingType,
      startTime: state.fromTime?.convertToHHmmFormat(
        inputFormat: DateFormat('h:mm a'),
        outputFormat: DateFormat('HH:mm'),
      ),
      endTime: state.toTime?.convertToHHmmFormat(inputFormat: DateFormat('h:mm a'), outputFormat: DateFormat('HH:mm')),
    );

    try {
      final result = await processRequest(
        () =>
            event.type == CreateShiftingType.create
                ? _shiftingRepository.addShifting(request: request)
                : _shiftingRepository.updateShifting(request: request),
        loadingHandler: _loadingHandler.handleLoading,
      );

      if (result != null) {
        emit(state.copyWith(status: ProgressStatus.success(result)));
      }
    } catch (error, stackTrace) {
      emit(state.copyWith(status: ProgressStatus.failed(error)));
      handleError(error, stackTrace);
    }
  }
}
