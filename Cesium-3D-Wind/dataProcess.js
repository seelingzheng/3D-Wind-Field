var DataProcess = (function () {
    var data;

    // 添加一个辅助函数来计算数组的最小值和最大值
    var calculateMinMax = function(array) {
        var min = array[0];
        var max = array[0];
        for (var i = 1; i < array.length; i++) {
            if (array[i] < min) min = array[i];
            if (array[i] > max) max = array[i];
        }
        return { min: min, max: max };
    };

    var loadNetCDF = function (filePath) {
        return new Promise(function (resolve) {
            var request = new XMLHttpRequest();
            request.open("GET", filePath);
            request.responseType = "arraybuffer";

            request.onload = function () {
                var arrayToMap = function (array) {
                    return array.reduce(function (map, object) {
                        map[object.name] = object;
                        return map;
                    }, {});
                };

                var NetCDF = new netcdfjs(request.response);
                data = {};

                var dimensions = arrayToMap(NetCDF.dimensions);
                data.dimensions = {};

                // 检查维度名称，支持不同的命名格式
                var lonDim =
                    dimensions["Lon"] ||
                    dimensions["lon"] ||
                    dimensions["longitude"] ||
                    dimensions["Longitude"];
                var latDim =
                    dimensions["Lat"] ||
                    dimensions["lat"] ||
                    dimensions["latitude"] ||
                    dimensions["Latitude"];

                if (!lonDim || !latDim) {
                    console.error("Required dimensions not found in NetCDF file");
                    return;
                }

                data.dimensions.lon = lonDim.size;
                data.dimensions.lat = latDim.size;
                data.dimensions.lev = 1; // 设置为1，因为没有lev维度

                var variables = arrayToMap(NetCDF.variables);
                
                // 检查变量是否存在
                var uVar = variables["VELU"] || variables["U"] || variables["u"];
                var vVar = variables["VELV"] || variables["V"] || variables["v"];
                
                if (!uVar || !vVar) {
                    console.error("Required wind components not found in NetCDF file");
                    return;
                }
                
                var uAttributes = arrayToMap(uVar.attributes) || {};
                var vAttributes = arrayToMap(vVar.attributes) || {};
                
                // 检查经纬度变量名称
                var lonVar = variables["Longitude"] || variables["longitude"] || variables["lon"] || variables["Lon"];
                var latVar = variables["Latitude"] || variables["latitude"] || variables["lat"] || variables["Lat"];
                
                if (!lonVar || !latVar) {
                    console.error("Required coordinate variables not found in NetCDF file");
                    return;
                }
                
                // 修改经纬度数据处理部分
                data.lon = {};
                data.lon.array = new Float32Array(NetCDF.getDataVariable(lonVar.name));
                // 确保经度在 [120.7, 122.0] 范围内
                data.lon.min = 120.7;
                data.lon.max = 122.0;
                
                data.lat = {};
                data.lat.array = new Float32Array(NetCDF.getDataVariable(latVar.name));
                // 确保纬度在 [29.9, 30.9] 范围内
                data.lat.min = 29.9;
                data.lat.max = 30.9;
            
                data.lev = {};
                data.lev.array = new Float32Array([1]); // 创建一个只包含1的数组
                data.lev.min = 1;
                data.lev.max = 1;
            
                // 获取完整的U和V数据 - 这里需要修改
                var rawU = NetCDF.getDataVariable(uVar.name); // 使用检测到的变量名
                var rawV = NetCDF.getDataVariable(vVar.name); // 使用检测到的变量名
            
                // 选择第一个时间点的数据
                var timeIndex = 0;
                var dataLength = data.dimensions.lon * data.dimensions.lat;
            
                data.U = {};
                data.U.array = new Float32Array(dataLength);
                data.V = {};
                data.V.array = new Float32Array(dataLength);
            
                // 提取指定时间点的数据
                for (var i = 0; i < dataLength; i++) {
                    data.U.array[i] = rawU[i + timeIndex * dataLength];
                    data.V.array[i] = rawV[i + timeIndex * dataLength];
                }
            
                // 安全地获取属性值，提供默认值
                var getAttributeValue = function(attributes, name, defaultValue) {
                    return attributes[name] ? Number(attributes[name].value) : defaultValue;
                };
            
                var uMinMax = calculateMinMax(data.U.array);
                var vMinMax = calculateMinMax(data.V.array);
            
                data.U.min = getAttributeValue(uAttributes, "min_value", uMinMax.min);
                data.U.max = getAttributeValue(uAttributes, "max_value", uMinMax.max);
                data.V.min = getAttributeValue(vAttributes, "min_value", vMinMax.min);
                data.V.max = getAttributeValue(vAttributes, "max_value", vMinMax.max);
            
                resolve(data);
            };
    
            request.send();
        });
    };

    var loadData = async function () {
        var ncFilePath = fileOptions.dataDirectory + fileOptions.dataFile;
        await loadNetCDF(ncFilePath);
    
        return data;
    };

    // 修改随机粒子生成函数
    var randomizeParticles = function (maxParticles, viewerParameters) {
        var array = new Float32Array(4 * maxParticles);
        for (var i = 0; i < maxParticles; i++) {
            array[4 * i] = data.lon.min + Math.random() * (data.lon.max - data.lon.min); // longitude
            array[4 * i + 1] = data.lat.min + Math.random() * (data.lat.max - data.lat.min); // latitude
            array[4 * i + 2] = data.lev.min + Math.random() * (data.lev.max - data.lev.min); // level
            array[4 * i + 3] = 0.0; // unused
        }
        return array;
    };

    return {
        loadData: loadData,
        randomizeParticles: randomizeParticles,
    };
})();
